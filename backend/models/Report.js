const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    reportCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    scanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scan',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reportStorageKey: {
      type: String,
      required: true,
    },
    reportVersion: {
      type: String,
      default: '1.0',
    },
    includedDoctorReviewId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DoctorReview',
      default: null,
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Report', reportSchema);
