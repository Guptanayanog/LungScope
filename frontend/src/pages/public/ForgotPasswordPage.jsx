import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound } from 'lucide-react';
import { forgotPasswordSchema } from '../../validation/schemas';
import api, { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

export default function ForgotPasswordPage() {
  const { addToast } = useToast();
  const [result, setResult] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = async (values) => {
    try {
      const res = await api.post('/auth/forgot-password', values);
      setResult(res.data);
      addToast('Password reset request processed.', 'success');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
      <div className="card-medical max-w-md w-full p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-secondary flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-primary">Forgot Password</h1>
            <p className="text-xs text-muted">Request a password reset token</p>
          </div>
        </div>

        {result ? (
          <div className="space-y-4">
            <p className="text-sm text-ink bg-blue-50 border border-blue-200 rounded-xl p-4">{result.message}</p>
            {result.devResetToken && (
              <div className="text-xs bg-amber-50 border border-amber-200 rounded-xl p-3 break-all">
                <p className="font-semibold text-amber-900">Development Mode Reset Token (SMTP unconfigured):</p>
                <code className="block mt-1 text-amber-950">{result.devResetToken}</code>
              </div>
            )}
            <Link to="/reset-password" className="btn-primary w-full">
              Proceed to Reset Password
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">Account Email</label>
              <input
                type="email"
                {...register('email')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                placeholder="you@example.com"
              />
              {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
            </div>
            <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
              {isSubmitting ? 'Sending...' : 'Request Reset'}
            </button>
          </form>
        )}

        <p className="text-center text-sm text-muted">
          <Link to="/login" className="text-secondary hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
