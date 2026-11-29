const mongoose = require('mongoose');

const consentRecordSchema = new mongoose.Schema(
  {
    consentType: {
      type: String,
      enum: ['terms_of_service', 'privacy_policy', 'medical_disclaimer', 'image_upload_permission'],
      required: true,
    },
    version: { type: String, default: '1.0' },
    acceptedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['patient', 'doctor', 'admin'],
      default: 'patient',
      index: true,
    },
    accountStatus: {
      type: String,
      enum: ['active', 'suspended', 'pending_verification'],
      default: 'active',
      index: true,
    },
    doctorVerification: {
      requestedDoctorAccess: { type: Boolean, default: false },
      isVerified: { type: Boolean, default: false },
      licenseNumber: { type: String, trim: true, default: '' },
      specialty: { type: String, trim: true, default: '' },
      institution: { type: String, trim: true, default: '' },
      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      verifiedAt: { type: Date, default: null },
    },
    profile: {
      phone: { type: String, trim: true, default: '' },
      dateOfBirth: { type: String, trim: true, default: '' },
      gender: { type: String, trim: true, default: '' },
      bio: { type: String, trim: true, maxlength: 500, default: '' },
    },
    patientReference: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    consentRecords: {
      type: [consentRecordSchema],
      default: [],
    },
    refreshTokens: {
      type: [
        {
          tokenHash: String,
          expiresAt: Date,
        },
      ],
      select: false,
      default: [],
    },
    resetPasswordTokenHash: { type: String, select: false, default: null },
    resetPasswordExpiresAt: { type: Date, select: false, default: null },
  },
  { timestamps: true }
);

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id,
    fullName: this.fullName,
    email: this.email,
    role: this.role,
    accountStatus: this.accountStatus,
    patientReference: this.patientReference,
    doctorVerification: {
      requestedDoctorAccess: Boolean(this.doctorVerification?.requestedDoctorAccess),
      isVerified: Boolean(this.doctorVerification?.isVerified),
      licenseNumber: this.doctorVerification?.licenseNumber || '',
      specialty: this.doctorVerification?.specialty || '',
      institution: this.doctorVerification?.institution || '',
      verifiedAt: this.doctorVerification?.verifiedAt || null,
    },
    profile: this.profile || {},
    consentRecords: this.consentRecords || [],
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('User', userSchema);
