const mongoose = require('mongoose');

const findingSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String, default: '' },
    score: { type: Number, required: true, min: 0, max: 1 },
    threshold: { type: Number, default: 0.5 },
    flagged: { type: Boolean, required: true },
    interpretation: { type: String, required: true },
    evaluationStatus: { type: String, default: 'RESEARCH_DECISION_SUPPORT' },
  },
  { _id: false }
);

const scanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    patientReference: {
      type: String,
      required: true,
      index: true,
    },
    assignedDoctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    imageStorageKey: {
      type: String,
      required: true,
    },
    heatmapStorageKey: {
      type: String,
      default: null,
    },
    heatmapOverlayStorageKey: {
      type: String,
      default: null,
    },
    heatmapTargetFinding: {
      type: String,
      default: null,
    },
    originalFileName: {
      type: String,
      required: true,
    },
    fileMimeType: {
      type: String,
      required: true,
    },
    fileSizeBytes: {
      type: Number,
      required: true,
    },
    imageMetadata: {
      width: Number,
      height: Number,
      originalFormat: String,
      colorMode: String,
      channels: Number,
      isDicom: { type: Boolean, default: false },
      dicomMetadata: { type: mongoose.Schema.Types.Mixed, default: null },
      qualityWarnings: { type: [String], default: [] },
      isSuitableForModel: { type: Boolean, default: true },
    },
    patientUploadConsent: {
      type: Boolean,
      required: true,
      default: false,
    },
    uploadDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    analysisStatus: {
      type: String,
      enum: ['uploaded', 'analyzing', 'completed', 'failed', 'model_not_configured'],
      default: 'uploaded',
      index: true,
    },
    modelVersion: {
      type: String,
      default: null,
    },
    modelName: {
      type: String,
      default: null,
    },
    datasetInfo: {
      type: String,
      default: null,
    },
    isDemoResult: {
      type: Boolean,
      default: false,
    },
    inferenceTimeMs: {
      type: Number,
      default: null,
    },
    findings: {
      type: [findingSchema],
      default: [],
    },
    summary: {
      flaggedFindings: { type: [String], default: [] },
      unflaggedFindings: { type: [String], default: [] },
      limitations: { type: [String], default: [] },
      qualityWarnings: { type: [String], default: [] },
      disclaimer: { type: String, default: '' },
    },
    analysisDate: {
      type: Date,
      default: null,
    },
    errorCode: {
      type: String,
      default: null,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    clinicalNotes: {
      type: String,
      maxlength: 1000,
      default: '',
    },
  },
  { timestamps: true }
);

scanSchema.index({ userId: 1, uploadDate: -1 });
scanSchema.index({ assignedDoctorId: 1, analysisStatus: 1 });

module.exports = mongoose.model('Scan', scanSchema);
