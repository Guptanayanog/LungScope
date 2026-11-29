import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional(),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    requestDoctorRole: z.boolean().optional().default(false),
    licenseNumber: z.string().optional().default(''),
    specialty: z.string().optional().default(''),
    institution: z.string().optional().default(''),
    acceptedTerms: z.boolean().refine((v) => v === true, {
      message: 'You must accept the Terms of Service.',
    }),
    acceptedPrivacy: z.boolean().refine((v) => v === true, {
      message: 'You must accept the Privacy Policy.',
    }),
    acceptedMedicalDisclaimer: z.boolean().refine((v) => v === true, {
      message: 'You must acknowledge the Medical Safety Disclaimer.',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })
  .refine(
    (data) => !data.requestDoctorRole || (data.licenseNumber && data.licenseNumber.trim().length >= 3),
    {
      message: 'Medical license number is required when requesting physician verification.',
      path: ['licenseNumber'],
    }
  );

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters.'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, 'Enter a valid reset token.'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const doctorReviewSchema = z.object({
  reviewStatus: z.enum(['reviewed', 'needs_followup', 'inconclusive']),
  humanInterpretation: z
    .string()
    .trim()
    .min(5, 'Clinical interpretation must be at least 5 characters.')
    .max(3000),
  reviewNotes: z.string().trim().max(3000).optional().default(''),
});
