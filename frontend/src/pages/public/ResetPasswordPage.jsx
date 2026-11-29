import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordSchema } from '../../validation/schemas';
import api, { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

export default function ResetPasswordPage() {
  const { addToast } = useToast();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(resetPasswordSchema) });

  const onSubmit = async (values) => {
    try {
      await api.post('/auth/reset-password', {
        token: values.token,
        newPassword: values.newPassword,
      });
      addToast('Password reset complete. Please sign in.', 'success');
      navigate('/login');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
      <div className="card-medical max-w-md w-full p-8 space-y-5">
        <h1 className="text-xl font-bold text-primary">Set New Password</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">Reset Token</label>
            <input
              type="text"
              {...register('token')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              placeholder="Paste reset token"
            />
            {errors.token && <p className="text-xs text-rose-600 mt-1">{errors.token.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">New Password</label>
            <input
              type="password"
              {...register('newPassword')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            {errors.newPassword && <p className="text-xs text-rose-600 mt-1">{errors.newPassword.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">Confirm Password</label>
            <input
              type="password"
              {...register('confirmPassword')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            {errors.confirmPassword && (
              <p className="text-xs text-rose-600 mt-1">{errors.confirmPassword.message}</p>
            )}
          </div>
          <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
            {isSubmitting ? 'Updating...' : 'Reset Password'}
          </button>
        </form>
        <p className="text-center text-sm text-muted">
          <Link to="/login" className="text-secondary hover:underline">
            Return to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
