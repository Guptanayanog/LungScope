const path = require('path');
const mongoose = require('mongoose');
const Scan = require('../models/Scan');
const Report = require('../models/Report');
const DoctorReview = require('../models/DoctorReview');
const Notification = require('../models/Notification');
const storageService = require('../services/storageService');
const aiClient = require('../services/aiClient');
const AppError = require('../utils/AppError');
const { validateUploadedXrayFile, sanitizeFileName } = require('../utils/fileValidator');
const { recordAuditLog } = require('../utils/auditLogger');

function canAccessScan(user, scan) {
  if (!user || !scan) return false;
  if (user.role === 'admin') return true;
  if (String(scan.userId) === String(user._id)) return true;
  if (
    user.role === 'doctor' &&
    user.doctorVerification?.isVerified &&
    scan.assignedDoctorId &&
    String(scan.assignedDoctorId) === String(user._id)
  ) {
    return true;
  }
  return false;
}

async function uploadScan(req, res, next) {
  try {
    const consent = req.body.patientUploadConsent === 'true' || req.body.patientUploadConsent === true;
    if (!consent) {
      return next(
        new AppError(
          400,
          'You must confirm permission to upload this medical image before proceeding.',
          'UPLOAD_CONSENT_REQUIRED'
        )
      );
    }

    const validation = validateUploadedXrayFile(req.file);
    if (!validation.valid) {
      return next(new AppError(400, validation.message, validation.code));
    }

    // Run deep image/DICOM validation via AI service if reachable
    let imageMetadata = {
      originalFormat: validation.signature,
      isDicom: validation.signature === 'DICOM',
      qualityWarnings: [],
      isSuitableForModel: true,
    };

    try {
      const aiVal = await aiClient.validateImage(req.file.buffer, sanitizeFileName(req.file.originalname));
      if (aiVal?.image_metadata) {
        imageMetadata = {
          width: aiVal.image_metadata.width,
          height: aiVal.image_metadata.height,
          originalFormat: aiVal.image_metadata.original_format,
          colorMode: aiVal.image_metadata.color_mode,
          channels: aiVal.image_metadata.channels,
          isDicom: aiVal.image_metadata.is_dicom,
          dicomMetadata: aiVal.image_metadata.dicom_metadata,
          qualityWarnings: aiVal.image_metadata.quality_warnings || [],
          isSuitableForModel: aiVal.image_metadata.is_suitable_for_model,
        };
      }
    } catch (aiErr) {
      // If AI service returned 400 image validation failure (corrupted, too small, etc.), reject upload!
      if (aiErr.response?.status === 400) {
        const detail = aiErr.response.data?.detail || {};
        return next(
          new AppError(
            400,
            detail.message || 'Image validation failed.',
            detail.error_code || 'INVALID_IMAGE'
          )
        );
      }
      // If AI service is temporarily unreachable during upload, still allow secure upload & warn
      imageMetadata.qualityWarnings.push(
        'Deep image verification deferred because AI service was unreachable at upload time.'
      );
    }

    const safeOriginalName = sanitizeFileName(req.file.originalname);
    const ext = path.extname(safeOriginalName).toLowerCase() || '.png';
    const imageStorageKey = await storageService.saveBuffer(req.file.buffer, ext, 'upload');

    const scan = await Scan.create({
      userId: req.user._id,
      patientReference: req.user.patientReference || `PAT-${String(req.user._id).slice(-6).toUpperCase()}`,
      imageStorageKey,
      originalFileName: safeOriginalName,
      fileMimeType: req.file.mimetype,
      fileSizeBytes: req.file.size,
      imageMetadata,
      patientUploadConsent: true,
      analysisStatus: 'uploaded',
      clinicalNotes: typeof req.body.clinicalNotes === 'string' ? req.body.clinicalNotes.slice(0, 1000) : '',
    });

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'SCAN_UPLOADED',
      resourceType: 'scan',
      resourceId: scan._id,
      outcome: 'success',
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: { scan },
    });
  } catch (err) {
    next(err);
  }
}

async function analyzeScan(req, res, next) {
  let scan = null;
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError(400, 'Invalid scan ID.', 'INVALID_ID'));
    }

    scan = await Scan.findById(req.params.id);
    if (!scan) {
      return next(new AppError(404, 'Scan not found.', 'SCAN_NOT_FOUND'));
    }
    if (!canAccessScan(req.user, scan)) {
      return next(new AppError(403, 'You do not have permission to analyze this scan.', 'FORBIDDEN'));
    }

    scan.analysisStatus = 'analyzing';
    scan.errorCode = null;
    scan.errorMessage = null;
    await scan.save();

    const imageBuffer = await storageService.readBuffer(scan.imageStorageKey, 'upload');
    const prediction = await aiClient.predict(imageBuffer, scan.originalFileName, true);

    // Save Grad-CAM heatmaps privately if returned
    if (prediction.heatmap_base64) {
      const hmBuf = Buffer.from(prediction.heatmap_base64, 'base64');
      scan.heatmapStorageKey = await storageService.saveBuffer(hmBuf, '.png', 'upload');
    }
    if (prediction.heatmap_overlay_base64) {
      const ovBuf = Buffer.from(prediction.heatmap_overlay_base64, 'base64');
      scan.heatmapOverlayStorageKey = await storageService.saveBuffer(ovBuf, '.png', 'upload');
    }

    scan.heatmapTargetFinding = prediction.heatmap_target_finding || null;
    scan.analysisStatus = 'completed';
    scan.modelName = prediction.model_name;
    scan.modelVersion = prediction.model_version;
    scan.datasetInfo = prediction.dataset_info;
    scan.isDemoResult = Boolean(prediction.is_demo);
    scan.inferenceTimeMs = prediction.inference_time_ms;
    scan.analysisDate = new Date();
    scan.imageMetadata = {
      width: prediction.image_metadata.width,
      height: prediction.image_metadata.height,
      originalFormat: prediction.image_metadata.original_format,
      colorMode: prediction.image_metadata.color_mode,
      channels: prediction.image_metadata.channels,
      isDicom: prediction.image_metadata.is_dicom,
      dicomMetadata: prediction.image_metadata.dicom_metadata,
      qualityWarnings: prediction.image_metadata.quality_warnings || [],
      isSuitableForModel: prediction.image_metadata.is_suitable_for_model,
    };
    scan.findings = (prediction.findings || []).map((f) => ({
      name: f.name,
      description: f.description,
      score: f.score,
      threshold: f.threshold,
      flagged: f.flagged,
      interpretation: f.interpretation,
      evaluationStatus: f.evaluation_status,
    }));
    scan.summary = {
      flaggedFindings: prediction.summary?.flagged_findings || [],
      unflaggedFindings: prediction.summary?.unflagged_findings || [],
      limitations: prediction.summary?.limitations || [],
      qualityWarnings: prediction.summary?.quality_warnings || [],
      disclaimer: prediction.summary?.disclaimer || '',
    };
    await scan.save();

    await Notification.create({
      userId: scan.userId,
      title: 'Chest X-ray Analysis Completed',
      message: `AI decision-support analysis finished for ${scan.originalFileName}. A qualified clinician should review results.`,
      type: 'success',
      link: `/dashboard/scans/${scan._id}`,
    });

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'SCAN_ANALYZED',
      resourceType: 'scan',
      resourceId: scan._id,
      outcome: 'success',
      details: `Model ${scan.modelVersion}`,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      data: { scan },
    });
  } catch (err) {
    if (scan) {
      const aiStatus = err.response?.status;
      const aiDetail = err.response?.data?.detail;
      if (aiStatus === 503 && aiDetail?.error_code === 'MODEL_NOT_CONFIGURED') {
        scan.analysisStatus = 'model_not_configured';
        scan.errorCode = 'MODEL_NOT_CONFIGURED';
        scan.errorMessage = aiDetail.message;
        await scan.save();
        return next(new AppError(503, aiDetail.message, 'MODEL_NOT_CONFIGURED'));
      }

      scan.analysisStatus = 'failed';
      scan.errorCode = aiDetail?.error_code || err.code || 'AI_SERVICE_ERROR';
      scan.errorMessage =
        aiDetail?.message ||
        (err.code === 'ECONNREFUSED'
          ? 'AI inference service is currently unavailable.'
          : err.message);
      await scan.save();

      return next(
        new AppError(
          aiStatus && aiStatus >= 400 && aiStatus < 500 ? aiStatus : 502,
          scan.errorMessage,
          scan.errorCode
        )
      );
    }
    next(err);
  }
}

async function listScans(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit || '10', 10)));
    const skip = (page - 1) * limit;

    const filter = { userId: req.user._id };
    if (req.query.status && req.query.status !== 'all') {
      filter.analysisStatus = req.query.status;
    }
    if (req.query.search) {
      const regex = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ originalFileName: regex }, { patientReference: regex }];
    }
    if (req.query.fromDate || req.query.toDate) {
      filter.uploadDate = {};
      if (req.query.fromDate) filter.uploadDate.$gte = new Date(req.query.fromDate);
      if (req.query.toDate) {
        const end = new Date(req.query.toDate);
        end.setHours(23, 59, 59, 999);
        filter.uploadDate.$lte = end;
      }
    }

    const sortDir = req.query.sort === 'oldest' ? 1 : -1;

    const [scans, total] = await Promise.all([
      Scan.find(filter).sort({ uploadDate: sortDir }).skip(skip).limit(limit),
      Scan.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        scans,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getDashboardStats(req, res, next) {
  try {
    const userId = req.user._id;
    const [totalScans, completedAnalyses, pendingAnalyses, failedAnalyses, totalReports, recentScans, recentReports, historyRaw] =
      await Promise.all([
        Scan.countDocuments({ userId }),
        Scan.countDocuments({ userId, analysisStatus: 'completed' }),
        Scan.countDocuments({ userId, analysisStatus: { $in: ['uploaded', 'analyzing'] } }),
        Scan.countDocuments({ userId, analysisStatus: { $in: ['failed', 'model_not_configured'] } }),
        Report.countDocuments({ userId }),
        Scan.find({ userId }).sort({ uploadDate: -1 }).limit(5),
        Report.find({ userId }).sort({ generatedAt: -1 }).limit(5).populate('scanId', 'originalFileName analysisDate'),
        Scan.aggregate([
          { $match: { userId } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$uploadDate' } },
              total: { $sum: 1 },
              completed: {
                $sum: { $cond: [{ $eq: ['$analysisStatus', 'completed'] }, 1, 0] },
              },
            },
          },
          { $sort: { _id: 1 } },
          { $limit: 14 },
        ]),
      ]);

    const history = historyRaw.map((h) => ({
      date: h._id,
      total: h.total,
      completed: h.completed,
    }));

    res.json({
      success: true,
      data: {
        counts: {
          totalScans,
          completedAnalyses,
          pendingAnalyses,
          failedAnalyses,
          totalReports,
        },
        recentScans,
        recentReports,
        history,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getScanById(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError(400, 'Invalid scan ID.', 'INVALID_ID'));
    }
    const scan = await Scan.findById(req.params.id);
    if (!scan) {
      return next(new AppError(404, 'Scan not found.', 'SCAN_NOT_FOUND'));
    }
    if (!canAccessScan(req.user, scan)) {
      await recordAuditLog({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'SCAN_ACCESS_DENIED',
        resourceType: 'scan',
        resourceId: req.params.id,
        outcome: 'denied',
        ipAddress: req.ip,
      });
      return next(new AppError(403, 'Access denied for this scan.', 'FORBIDDEN'));
    }

    const [reviews, reports] = await Promise.all([
      DoctorReview.find({ scanId: scan._id })
        .sort({ reviewedAt: -1 })
        .populate('doctorId', 'fullName doctorVerification.specialty doctorVerification.institution'),
      Report.find({ scanId: scan._id }).sort({ generatedAt: -1 }),
    ]);

    res.json({
      success: true,
      data: { scan, doctorReviews: reviews, reports },
    });
  } catch (err) {
    next(err);
  }
}

async function streamScanImage(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError(400, 'Invalid scan ID.', 'INVALID_ID'));
    }
    const scan = await Scan.findById(req.params.id);
    if (!scan) {
      return next(new AppError(404, 'Scan not found.', 'SCAN_NOT_FOUND'));
    }
    if (!canAccessScan(req.user, scan)) {
      return next(new AppError(403, 'Access denied.', 'FORBIDDEN'));
    }

    const kind = req.params.kind || 'original';
    let key = scan.imageStorageKey;
    let contentType = scan.fileMimeType || 'image/png';

    if (kind === 'heatmap') {
      key = scan.heatmapStorageKey;
      contentType = 'image/png';
    } else if (kind === 'overlay') {
      key = scan.heatmapOverlayStorageKey;
      contentType = 'image/png';
    }

    if (!key) {
      return next(new AppError(404, 'Requested image visualization is not available.', 'IMAGE_NOT_AVAILABLE'));
    }

    const buffer = await storageService.readBuffer(key, 'upload');
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
}

async function deleteScan(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError(400, 'Invalid scan ID.', 'INVALID_ID'));
    }
    const scan = await Scan.findById(req.params.id);
    if (!scan) {
      return next(new AppError(404, 'Scan not found.', 'SCAN_NOT_FOUND'));
    }
    if (req.user.role !== 'admin' && String(scan.userId) !== String(req.user._id)) {
      return next(new AppError(403, 'Only the scan owner or an administrator can delete this scan.', 'FORBIDDEN'));
    }

    await storageService.deleteFile(scan.imageStorageKey, 'upload');
    await storageService.deleteFile(scan.heatmapStorageKey, 'upload');
    await storageService.deleteFile(scan.heatmapOverlayStorageKey, 'upload');

    const reports = await Report.find({ scanId: scan._id });
    for (const r of reports) {
      await storageService.deleteFile(r.reportStorageKey, 'report');
    }
    await Report.deleteMany({ scanId: scan._id });
    await DoctorReview.deleteMany({ scanId: scan._id });
    await Scan.deleteOne({ _id: scan._id });

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'SCAN_DELETED',
      resourceType: 'scan',
      resourceId: scan._id,
      outcome: 'success',
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Scan and associated files deleted.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  uploadScan,
  analyzeScan,
  listScans,
  getDashboardStats,
  getScanById,
  streamScanImage,
  deleteScan,
};
