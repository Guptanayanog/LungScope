const mongoose = require('mongoose');
const Scan = require('../models/Scan');
const User = require('../models/User');
const DoctorReview = require('../models/DoctorReview');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const { recordAuditLog } = require('../utils/auditLogger');

async function getAuthorizedPatients(req, res, next) {
  try {
    const matchFilter = req.user.role === 'admin' ? {} : { assignedDoctorId: req.user._id };
    const scans = await Scan.find(matchFilter).select('userId patientReference uploadDate analysisStatus');
    const userIds = [...new Set(scans.map((s) => String(s.userId)))];
    const patients = await User.find({ _id: { $in: userIds } }).select('fullName email patientReference createdAt');

    const enriched = patients.map((p) => {
      const patientScans = scans.filter((s) => String(s.userId) === String(p._id));
      return {
        id: p._id,
        fullName: p.fullName,
        email: p.email,
        patientReference: p.patientReference,
        assignedScanCount: patientScans.length,
      };
    });

    res.json({ success: true, data: { patients: enriched } });
  } catch (err) {
    next(err);
  }
}

async function getAssignedScans(req, res, next) {
  try {
    const filter = req.user.role === 'admin' ? {} : { assignedDoctorId: req.user._id };
    if (req.query.status && req.query.status !== 'all') {
      filter.analysisStatus = req.query.status;
    }
    const scans = await Scan.find(filter)
      .sort({ uploadDate: -1 })
      .populate('userId', 'fullName patientReference');

    const scanIds = scans.map((s) => s._id);
    const reviews = await DoctorReview.find({ scanId: { $in: scanIds } }).sort({ reviewedAt: -1 });
    const reviewMap = new Map();
    reviews.forEach((r) => {
      const key = String(r.scanId);
      if (!reviewMap.has(key)) reviewMap.set(key, r);
    });

    const data = scans.map((s) => ({
      ...s.toObject(),
      latestReview: reviewMap.get(String(s._id)) || null,
    }));

    res.json({ success: true, data: { scans: data } });
  } catch (err) {
    next(err);
  }
}

async function submitReview(req, res, next) {
  try {
    const { scanId, reviewStatus, humanInterpretation, reviewNotes } = req.body;
    if (!mongoose.Types.ObjectId.isValid(scanId)) {
      return next(new AppError(400, 'Invalid scan ID.', 'INVALID_ID'));
    }
    const scan = await Scan.findById(scanId);
    if (!scan) {
      return next(new AppError(404, 'Scan not found.', 'SCAN_NOT_FOUND'));
    }

    if (
      req.user.role !== 'admin' &&
      (!scan.assignedDoctorId || String(scan.assignedDoctorId) !== String(req.user._id))
    ) {
      return next(
        new AppError(403, 'You are not assigned to review this patient scan.', 'NOT_ASSIGNED_TO_SCAN')
      );
    }

    const review = await DoctorReview.create({
      scanId: scan._id,
      doctorId: req.user._id,
      reviewStatus: reviewStatus || 'reviewed',
      humanInterpretation,
      reviewNotes: reviewNotes || '',
      reviewedAt: new Date(),
    });

    await Notification.create({
      userId: scan.userId,
      title: 'Physician Review Added',
      message: `Dr. ${req.user.fullName} added a clinical interpretation for ${scan.originalFileName}.`,
      type: 'info',
      link: `/dashboard/scans/${scan._id}`,
    });

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'DOCTOR_REVIEW_SUBMITTED',
      resourceType: 'doctor_review',
      resourceId: review._id,
      outcome: 'success',
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: { review } });
  } catch (err) {
    next(err);
  }
}

async function getReviews(req, res, next) {
  try {
    const filter = req.user.role === 'admin' ? {} : { doctorId: req.user._id };
    const reviews = await DoctorReview.find(filter)
      .sort({ reviewedAt: -1 })
      .populate('scanId', 'originalFileName patientReference uploadDate analysisStatus');
    res.json({ success: true, data: { reviews } });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAuthorizedPatients,
  getAssignedScans,
  submitReview,
  getReviews,
};
