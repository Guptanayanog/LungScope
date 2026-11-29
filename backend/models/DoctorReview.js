const mongoose = require('mongoose');

const doctorReviewSchema = new mongoose.Schema(
  {
    scanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scan',
      required: true,
      index: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reviewStatus: {
      type: String,
      enum: ['reviewed', 'needs_followup', 'inconclusive'],
      default: 'reviewed',
    },
    humanInterpretation: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 3000,
    },
    reviewNotes: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

doctorReviewSchema.index({ scanId: 1, reviewedAt: -1 });

module.exports = mongoose.model('DoctorReview', doctorReviewSchema);
