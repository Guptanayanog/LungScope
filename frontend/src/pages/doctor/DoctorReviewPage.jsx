import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Stethoscope, ArrowLeft, CheckCircle2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { doctorReviewSchema } from '../../validation/schemas';
import { useToast } from '../../contexts/ToastContext';
import AuthImage from '../../components/AuthImage';
import { PageSkeleton, ErrorState, StatusBadge } from '../../components/CommonUI';

export default function DoctorReviewPage() {
  const { scanId } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(doctorReviewSchema),
    defaultValues: { reviewStatus: 'reviewed', humanInterpretation: '', reviewNotes: '' },
  });

  const loadScan = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/scans/${scanId}`);
      setData(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load scan for review.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadScan();
  }, [scanId]);

  const onSubmit = async (values) => {
    try {
      await api.post('/doctor/reviews', { scanId, ...values });
      addToast('Clinical review saved separately from AI output.', 'success');
      reset();
      await loadScan();
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Failed to submit review.'), 'error');
    }
  };

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadScan} />;

  const { scan, doctorReviews = [] } = data;

  return (
    <div className="space-y-6">
      <button type="button" onClick={() => navigate('/doctor')} className="btn-secondary text-xs">
        <ArrowLeft className="w-4 h-4" />
        Back to Clinician Queue
      </button>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">Physician Scan Review</h1>
          <p className="text-sm text-muted">
            Patient Ref: <span className="font-mono font-semibold text-ink">{scan.patientReference}</span> •{' '}
            {scan.originalFileName}
          </p>
        </div>
        <StatusBadge status={scan.analysisStatus} />
      </div>

      {/* Radiograph & Overlay */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card-medical p-4 space-y-2">
          <p className="text-xs font-semibold uppercase text-muted">Original Radiograph</p>
          <div className="h-72 bg-slate-950 rounded-xl flex items-center justify-center overflow-hidden">
            <AuthImage src={`/scans/${scan._id}/image/original`} alt="Original" className="max-h-72 object-contain" />
          </div>
        </div>
        <div className="card-medical p-4 space-y-2">
          <p className="text-xs font-semibold uppercase text-muted">
            AI Explanatory Heatmap ({scan.heatmapTargetFinding || 'N/A'})
          </p>
          <div className="h-72 bg-slate-950 rounded-xl flex items-center justify-center overflow-hidden">
            {scan.heatmapOverlayStorageKey ? (
              <AuthImage src={`/scans/${scan._id}/image/overlay`} alt="Overlay" className="max-h-72 object-contain" />
            ) : (
              <span className="text-xs text-slate-400">Heatmap not generated</span>
            )}
          </div>
        </div>
      </div>

      {/* AI Predictions Reference + Separate Human Interpretation Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-medical p-6 space-y-3">
          <h2 className="text-base font-bold text-ink">AI Decision-Support Output (Reference Only)</h2>
          {scan.findings?.length ? (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {scan.findings.map((f) => (
                <div
                  key={f.name}
                  className="flex items-center justify-between text-xs border border-slate-200 rounded-lg px-3 py-2"
                >
                  <span className="font-medium text-ink">{f.name}</span>
                  <span className={f.flagged ? 'font-bold text-amber-700' : 'text-muted'}>
                    Score: {Number(f.score).toFixed(2)} {f.flagged ? '(Flagged)' : ''}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No AI predictions recorded for this study.</p>
          )}
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="card-medical p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-secondary" />
            <h2 className="text-base font-bold text-ink">Add Independent Human Clinical Review</h2>
          </div>

          <div>
            <label className="block text-sm font-medium text-ink mb-1">Review Disposition</label>
            <select
              {...register('reviewStatus')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="reviewed">Reviewed</option>
              <option value="needs_followup">Needs Follow-up</option>
              <option value="inconclusive">Inconclusive / Repeat Imaging</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-ink mb-1">Human Clinical Interpretation *</label>
            <textarea
              rows={4}
              {...register('humanInterpretation')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              placeholder="Document your independent radiological impression..."
            />
            {errors.humanInterpretation && (
              <p className="text-xs text-rose-600 mt-1">{errors.humanInterpretation.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-ink mb-1">Additional Review Notes</label>
            <textarea
              rows={2}
              {...register('reviewNotes')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              placeholder="Optional correlation notes..."
            />
          </div>

          <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
            <CheckCircle2 className="w-4 h-4" />
            {isSubmitting ? 'Saving Review...' : 'Submit Physician Review'}
          </button>
        </form>
      </div>

      {doctorReviews.length > 0 && (
        <div className="card-medical p-6 space-y-3">
          <h2 className="text-base font-bold text-ink">Existing Reviews on This Scan</h2>
          {doctorReviews.map((rev) => (
            <div key={rev._id} className="rounded-xl border border-slate-200 p-4 text-sm space-y-1">
              <div className="flex justify-between text-xs text-muted">
                <span className="font-bold text-primary">{rev.doctorId?.fullName || 'Clinician'}</span>
                <span>{new Date(rev.reviewedAt).toLocaleString()}</span>
              </div>
              <p className="font-medium text-ink">{rev.humanInterpretation}</p>
              {rev.reviewNotes && <p className="text-xs text-muted">{rev.reviewNotes}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
