const { z } = require('zod');

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Please provide a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128)
    .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
    .regex(/[0-9]/, 'Password must include at least one number.'),
  requestDoctorRole: z.boolean().optional().default(false),
  licenseNumber: z.string().trim().max(80).optional().default(''),
  specialty: z.string().trim().max(120).optional().default(''),
  institution: z.string().trim().max(160).optional().default(''),
  acceptedTerms: z.literal(true, { errorMap: () => ({ message: 'Terms of Service must be accepted.' }) }),
  acceptedPrivacy: z.literal(true, { errorMap: () => ({ message: 'Privacy Policy must be accepted.' }) }),
  acceptedMedicalDisclaimer: z.literal(true, {
    errorMap: () => ({ message: 'Medical Disclaimer must be acknowledged.' }),
  }),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required.'),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional(),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required.'),
});

const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Valid reset token is required.'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters.')
    .regex(/[A-Z]/, 'New password must include at least one uppercase letter.')
    .regex(/[0-9]/, 'New password must include at least one number.'),
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  profile: z
    .object({
      phone: z.string().trim().max(30).optional(),
      dateOfBirth: z.string().trim().max(20).optional(),
      gender: z.string().trim().max(30).optional(),
      bio: z.string().trim().max(500).optional(),
    })
    .optional(),
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters.')
    .regex(/[A-Z]/, 'New password must include at least one uppercase letter.')
    .regex(/[0-9]/, 'New password must include at least one number.')
    .optional(),
});

const doctorReviewSchema = z.object({
  scanId: z.string().min(10),
  reviewStatus: z.enum(['reviewed', 'needs_followup', 'inconclusive']).default('reviewed'),
  humanInterpretation: z
    .string()
    .trim()
    .min(5, 'Clinical interpretation must be at least 5 characters.')
    .max(3000),
  reviewNotes: z.string().trim().max(3000).optional().default(''),
});

const updateUserStatusSchema = z.object({
  accountStatus: z.enum(['active', 'suspended', 'pending_verification']),
});

const updateUserRoleSchema = z.object({
  role: z.enum(['patient', 'doctor', 'admin']),
  verifyDoctor: z.boolean().optional(),
});

const assignDoctorSchema = z.object({
  doctorId: z.string().nullable(),
});

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Name is required.').max(120),
  email: z.string().trim().email('Valid email is required.'),
  subject: z.string().trim().min(3, 'Subject is required.').max(200),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(4000),
});

module.exports = {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  doctorReviewSchema,
  updateUserStatusSchema,
  updateUserRoleSchema,
  assignDoctorSchema,
  contactSchema,
};
