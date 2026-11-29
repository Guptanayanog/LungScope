import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Send, CheckCircle2, Mail } from 'lucide-react';
import { contactSchema } from '../../validation/schemas';
import api, { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

export default function ContactPage() {
  const { addToast } = useToast();
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(contactSchema) });

  const onSubmit = async (values) => {
    try {
      await api.post('/contact', values);
      setSubmitted(true);
      reset();
      addToast('Message submitted successfully.', 'success');
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Failed to send message.'), 'error');
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div className="text-center mb-10">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-secondary flex items-center justify-center mx-auto mb-3">
          <Mail className="w-6 h-6" />
        </div>
        <h1 className="text-3xl font-extrabold text-primary">Contact LungScope AI</h1>
        <p className="text-sm text-muted mt-2">
          Questions about research collaboration, physician verification, or platform deployment? Reach out below.
        </p>
      </div>

      {submitted ? (
        <div className="card-medical p-8 text-center space-y-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <h2 className="text-xl font-bold text-ink">Thank You for Reaching Out</h2>
          <p className="text-sm text-muted">
            Your message has been recorded. Please note this contact form is not monitored for medical emergencies.
          </p>
          <button type="button" onClick={() => setSubmitted(false)} className="btn-secondary">
            Send Another Message
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="card-medical p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">Full Name</label>
              <input
                type="text"
                {...register('name')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
                placeholder="Dr. Alex Morgan"
              />
              {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">Email Address</label>
              <input
                type="email"
                {...register('email')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
                placeholder="alex@institution.org"
              />
              {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">Subject</label>
            <input
              type="text"
              {...register('subject')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
              placeholder="Model integration / Physician onboarding"
            />
            {errors.subject && <p className="text-xs text-rose-600 mt-1">{errors.subject.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">Message</label>
            <textarea
              rows={5}
              {...register('message')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
              placeholder="How can we help?"
            />
            {errors.message && <p className="text-xs text-rose-600 mt-1">{errors.message.message}</p>}
          </div>

          <button type="submit" disabled={isSubmitting} className="btn-primary w-full sm:w-auto">
            <Send className="w-4 h-4" />
            {isSubmitting ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      )}
    </div>
  );
}
