const crypto = require('crypto');
const mongoose = require('mongoose');
const Scan = require('../models/Scan');
const Report = require('../models/Report');
const DoctorReview = require('../models/DoctorReview');
const User = require('../models/User');
const storageService = require('../services/storageService');
const { generateAnalysisReportPdf } = require('../services/pdfService');
const AppError = require('../utils/AppError');
const { recordAuditLog } = require('../utils/auditLogger');

function canAccessScanOrReport(user, ownerId, assignedDoctorId = null) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (String(ownerId) === String(user._id)) return true;
  if (
    user.role === 'doctor' &&
    user.doctorVerification?.isVerified &&
    assignedDoctorId &&
    String(assignedDoctorId) === String(user._id)
  ) {
    return true;
  }
  return false;
}

async function generateReport(req, res, next) {
  try {
    const { scanId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(scanId)) {
      return next(new AppError(400, 'Invalid scan ID.', 'INVALID_ID'));
    }

    const scan = await Scan.findById(scanId);
    if (!scan) {
      return next(new AppError(404, 'Scan not found.', 'SCAN_NOT_FOUND'));
    }
    if (!canAccessScanOrReport(req.user, scan.userId, scan.assignedDoctorId)) {
      return next(new AppError(403, 'Access denied.', 'FORBIDDEN'));
    }
    if (scan.analysisStatus !== 'completed') {
      return next(
        new AppError(
          400,
          'A PDF report can only be generated after AI analysis completes successfully.',
          'ANALYSIS_NOT_COMPLETED'
        )
      );
    }

    let originalBuffer = null;
    let overlayBuffer = null;
    try {
      if (!scan.imageMetadata?.isDicom) {
        originalBuffer = await storageService.readBuffer(scan.imageStorageKey, 'upload');
      }
      if (scan.heatmapOverlayStorageKey) {
        overlayBuffer = await storageService.readBuffer(scan.heatmapOverlayStorageKey, 'upload');
      }
    } catch (_readErr) {
      // Proceed even if an image preview cannot be embedded
    }

    const latestReview = await DoctorReview.findOne({ scanId: scan._id }).sort({ reviewedAt: -1 });
    const doctorUser = latestReview ? await User.findById(latestReview.doctorId) : null;

    const reportCode = `RPT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const pdfBuffer = await generateAnalysisReportPdf({
      reportCode,
      scan,
      originalImageBuffer: originalBuffer,
      heatmapOverlayBuffer: overlayBuffer,
      doctorReview: latestReview,
      doctorUser,
    });

    const reportStorageKey = await storageService.saveBuffer(pdfBuffer, '.pdf', 'report');
    const report = await Report.create({
      reportCode,
      scanId: scan._id,
      userId: scan.userId,
      reportStorageKey,
      reportVersion: '1.0',
      includedDoctorReviewId: latestReview?._id || null,
      generatedAt: new Date(),
    });

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'REPORT_GENERATED',
      resourceType: 'report',
      resourceId: report._id,
      outcome: 'success',
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: { report },
    });
  } catch (err) {
    next(err);
  }
}

async function listReports(req, res, next) {
  try {
    const reports = await Report.find({ userId: req.user._id })
      .sort({ generatedAt: -1 })
      .populate('scanId', 'originalFileName analysisDate modelVersion analysisStatus isDemoResult');
    res.json({ success: true, data: { reports } });
  } catch (err) {
    next(err);
  }
}

async function getReport(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError(400, 'Invalid report ID.', 'INVALID_ID'));
    }
    const report = await Report.findById(req.params.id).populate('scanId');
    if (!report) {
      return next(new AppError(404, 'Report not found.', 'REPORT_NOT_FOUND'));
    }
    if (!canAccessScanOrReport(req.user, report.userId, report.scanId?.assignedDoctorId)) {
      return next(new AppError(403, 'Access denied.', 'FORBIDDEN'));
    }
    res.json({ success: true, data: { report } });
  } catch (err) {
    next(err);
  }
}

async function downloadReport(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError(400, 'Invalid report ID.', 'INVALID_ID'));
    }
    const report = await Report.findById(req.params.id).populate('scanId');
    if (!report) {
      return next(new AppError(404, 'Report not found.', 'REPORT_NOT_FOUND'));
    }
    if (!canAccessScanOrReport(req.user, report.userId, report.scanId?.assignedDoctorId)) {
      return next(new AppError(403, 'Access denied.', 'FORBIDDEN'));
    }

    const pdfBuffer = await storageService.readBuffer(report.reportStorageKey, 'report');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="LungScope_${report.reportCode}.pdf"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  generateReport,
  listReports,
  getReport,
  downloadReport,
};
