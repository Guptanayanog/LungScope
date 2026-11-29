import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, UserPlus, AlertCircle, Info } from 'lucide-react';
import { registerSchema } from '../../validation/schemas';
import { useAuth } from '../../contexts/AuthContext';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      requestDoctorRole: false,
      licenseNumber: '',
      specialty: '',
      institution: '',
      acceptedTerms: false,
      acceptedPrivacy: false,
      acceptedMedicalDisclaimer: false,
    },
  });

  const requestDoctorRole = watch('requestDoctorRole');

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await registerUser(values);
      addToast('Account created successfully.', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Registration failed.'));
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12">
      <div className="card-medical max-w-lg w-full p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">Create Your LungScope AI Account</h1>
          <p className="text-sm text-muted mt-1">
            Register as a patient or submit physician credentials for administrator verification.
          </p>
        </div>

        {serverError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 flex items-start gap-2.5 text-sm text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="fullName" className="block text-sm font-medium text-ink mb-1.5">
              Full Name
            </label>
            <input
              id="fullName"
              type="text"
              {...register('fullName')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
              placeholder="Jordan Rivera"
            />
            {errors.fullName && <p className="text-xs text-rose-600 mt-1">{errors.fullName.message}</p>}
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-ink mb-1.5">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              {...register('email')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
              placeholder="jordan@example.com"
            />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-ink mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  {...register('password')}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-10 text-sm focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
                  placeholder="Min 8 chars, 1 upper, 1 num"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>}
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-ink mb-1.5">
                Confirm Password
              </label>
              <input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                {...register('confirmPassword')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
                placeholder="Repeat password"
              />
              {errors.confirmPassword && (
                <p className="text-xs text-rose-600 mt-1">{errors.confirmPassword.message}</p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                {...register('requestDoctorRole')}
                className="mt-0.5 rounded border-slate-300 text-secondary"
              />
              <span className="text-sm font-medium text-ink">
                Request Physician / Radiologist Verification (requires administrator approval)
              </span>
            </label>

            {requestDoctorRole && (
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div className="flex items-start gap-2 text-xs text-blue-900 bg-blue-50 p-2.5 rounded-lg">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Doctor access is never granted automatically. Your account will start with standard patient
                    permissions until an administrator verifies your credentials.
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <input
                      type="text"
                      {...register('licenseNumber')}
                      placeholder="Medical License Number *"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                    />
                    {errors.licenseNumber && (
                      <p className="text-xs text-rose-600 mt-1">{errors.licenseNumber.message}</p>
                    )}
                  </div>
                  <input
                    type="text"
                    {...register('specialty')}
                    placeholder="Specialty (e.g. Pulmonology)"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                  />
                </div>
                <input
                  type="text"
                  {...register('institution')}
                  placeholder="Hospital / Institution"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                />
              </div>
            )}
          </div>

          <div className="space-y-2.5 text-sm">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input type="checkbox" {...register('acceptedTerms')} className="mt-0.5 rounded border-slate-300" />
              <span className="text-muted">I agree to the Terms of Service.</span>
            </label>
            {errors.acceptedTerms && <p className="text-xs text-rose-600">{errors.acceptedTerms.message}</p>}

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input type="checkbox" {...register('acceptedPrivacy')} className="mt-0.5 rounded border-slate-300" />
              <span className="text-muted">I consent to the Privacy Policy for private scan storage.</span>
            </label>
            {errors.acceptedPrivacy && <p className="text-xs text-rose-600">{errors.acceptedPrivacy.message}</p>}

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                {...register('acceptedMedicalDisclaimer')}
                className="mt-0.5 rounded border-slate-300"
              />
              <span className="text-muted">
                I acknowledge that LungScope AI is for research/decision support only and does not provide medical
                diagnoses.
              </span>
            </label>
            {errors.acceptedMedicalDisclaimer && (
              <p className="text-xs text-rose-600">{errors.acceptedMedicalDisclaimer.message}</p>
            )}
          </div>

          <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3">
            <UserPlus className="w-4 h-4" />
            {isSubmitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-sm text-muted">
          Already registered?{' '}
          <Link to="/login" className="text-secondary font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
