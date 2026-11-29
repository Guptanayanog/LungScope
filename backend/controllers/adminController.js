const mongoose = require('mongoose');
const User = require('../models/User');
const Scan = require('../models/Scan');
const Report = require('../models/Report');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const SystemConfig = require('../models/SystemConfig');
const aiClient = require('../services/aiClient');
const AppError = require('../utils/AppError');
const { recordAuditLog } = require('../utils/auditLogger');

async function getDashboard(req, res, next) {
  try {
    const [
      totalUsers,
      pendingDoctors,
      totalScans,
      completedAnalyses,
      pendingAnalyses,
      failedAnalyses,
      totalReports,
      aiHealth,
      recentErrors,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({
        'doctorVerification.requestedDoctorAccess': true,
        'doctorVerification.isVerified': false,
      }),
      Scan.countDocuments(),
      Scan.countDocuments({ analysisStatus: 'completed' }),
      Scan.countDocuments({ analysisStatus: { $in: ['uploaded', 'analyzing'] } }),
      Scan.countDocuments({ analysisStatus: { $in: ['failed', 'model_not_configured'] } }),
      Report.countDocuments(),
      aiClient.getHealth(),
      Scan.find({ analysisStatus: { $in: ['failed', 'model_not_configured'] } })
        .sort({ updatedAt: -1 })
        .limit(5)
        .select('originalFileName errorCode errorMessage updatedAt'),
    ]);

    res.json({
      success: true,
      data: {
        counts: {
          totalUsers,
          pendingDoctors,
          totalScans,
          completedAnalyses,
          pendingAnalyses,
          failedAnalyses,
          totalReports,
        },
        aiHealth,
        recentErrors,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.role && req.query.role !== 'all') filter.role = req.query.role;
    if (req.query.search) {
      const regex = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ fullName: regex }, { email: regex }, { patientReference: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        users: users.map((u) => u.toSafeObject()),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError(400, 'Invalid user ID.', 'INVALID_ID'));
    }
    const { accountStatus } = req.body;
    if (String(req.params.id) === String(req.user._id) && accountStatus === 'suspended') {
      return next(new AppError(400, 'Administrators cannot suspend their own account.', 'SELF_SUSPEND_FORBIDDEN'));
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { accountStatus },
      { new: true }
    );
    if (!user) {
      return next(new AppError(404, 'User not found.', 'USER_NOT_FOUND'));
    }

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'USER_STATUS_UPDATED',
      resourceType: 'user',
      resourceId: user._id,
      outcome: 'success',
      details: `Set status=${accountStatus}`,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: { user: user.toSafeObject() } });
  } catch (err) {
    next(err);
  }
}

async function updateUserRole(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError(400, 'Invalid user ID.', 'INVALID_ID'));
    }
    const { role, verifyDoctor } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) {
      return next(new AppError(404, 'User not found.', 'USER_NOT_FOUND'));
    }

    user.role = role;
    if (role === 'doctor') {
      user.doctorVerification = {
        ...user.doctorVerification?.toObject?.(),
        requestedDoctorAccess: true,
        isVerified: verifyDoctor !== false,
        verifiedBy: verifyDoctor !== false ? req.user._id : null,
        verifiedAt: verifyDoctor !== false ? new Date() : null,
      };
      if (verifyDoctor !== false) {
        await Notification.create({
          userId: user._id,
          title: 'Physician Account Verified',
          message: 'An administrator has approved and verified your physician portal access.',
          type: 'success',
          link: '/doctor',
        });
      }
    } else if (verifyDoctor === false) {
      user.doctorVerification.isVerified = false;
    }

    await user.save();

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'USER_ROLE_UPDATED',
      resourceType: 'user',
      resourceId: user._id,
      outcome: 'success',
      details: `Set role=${role}, verifyDoctor=${Boolean(verifyDoctor)}`,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: { user: user.toSafeObject() } });
  } catch (err) {
    next(err);
  }
}

async function listAllScans(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.status && req.query.status !== 'all') filter.analysisStatus = req.query.status;

    const [scans, total] = await Promise.all([
      Scan.find(filter)
        .sort({ uploadDate: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'fullName email patientReference')
        .populate('assignedDoctorId', 'fullName email'),
      Scan.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        scans,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
      },
    });
  } catch (err) {
    next(err);
  }
}

async function assignScanDoctor(req, res, next) {
  try {
    const { doctorId } = req.body;
    const scan = await Scan.findById(req.params.id);
    if (!scan) {
      return next(new AppError(404, 'Scan not found.', 'SCAN_NOT_FOUND'));
    }

    if (doctorId) {
      const doctor = await User.findById(doctorId);
      if (!doctor || doctor.role !== 'doctor' || !doctor.doctorVerification?.isVerified) {
        return next(new AppError(400, 'Selected user is not a verified physician.', 'INVALID_DOCTOR'));
      }
      scan.assignedDoctorId = doctor._id;
      await Notification.create({
        userId: doctor._id,
        title: 'New Scan Assigned for Review',
        message: `Scan ${scan.originalFileName} (${scan.patientReference}) has been assigned to you.`,
        type: 'info',
        link: `/doctor/review/${scan._id}`,
      });
    } else {
      scan.assignedDoctorId = null;
    }

    await scan.save();
    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'SCAN_DOCTOR_ASSIGNED',
      resourceType: 'scan',
      resourceId: scan._id,
      outcome: 'success',
      details: doctorId ? `Assigned doctor ${doctorId}` : 'Unassigned doctor',
      ipAddress: req.ip,
    });

    res.json({ success: true, data: { scan } });
  } catch (err) {
    next(err);
  }
}

async function getAuditLogs(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '25', 10)));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.outcome && req.query.outcome !== 'all') filter.outcome = req.query.outcome;
    if (req.query.action) {
      filter.action = new RegExp(String(req.query.action).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .populate('actorId', 'fullName email role'),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        logs,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getSystemHealth(req, res, next) {
  try {
    const aiHealth = await aiClient.getHealth();
    let config = await SystemConfig.findOne({ key: 'global' });
    if (!config) {
      config = await SystemConfig.create({ key: 'global' });
    }
    const dbReady = mongoose.connection.readyState === 1;

    res.json({
      success: true,
      data: {
        backend: { status: 'UP', uptimeSeconds: Math.round(process.uptime()) },
        database: { status: dbReady ? 'CONNECTED' : 'DISCONNECTED' },
        aiService: aiHealth,
        config,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateSystemConfig(req, res, next) {
  try {
    const { activeModelVersion, allowAnalysisUploads, requireDoctorReviewForExport } = req.body;
    const config = await SystemConfig.findOneAndUpdate(
      { key: 'global' },
      {
        ...(activeModelVersion ? { activeModelVersion } : {}),
        ...(typeof allowAnalysisUploads === 'boolean' ? { allowAnalysisUploads } : {}),
        ...(typeof requireDoctorReviewForExport === 'boolean' ? { requireDoctorReviewForExport } : {}),
        updatedBy: req.user._id,
      },
      { upsert: true, new: true }
    );
    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'SYSTEM_CONFIG_UPDATED',
      resourceType: 'system_config',
      resourceId: config._id,
      outcome: 'success',
      ipAddress: req.ip,
    });
    res.json({ success: true, data: { config } });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
  listUsers,
  updateUserStatus,
  updateUserRole,
  listAllScans,
  assignScanDoctor,
  getAuditLogs,
  getSystemHealth,
  updateSystemConfig,
};
