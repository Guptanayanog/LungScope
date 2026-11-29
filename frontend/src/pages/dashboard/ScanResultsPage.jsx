import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  X,
  Download,
  FileText,
  AlertTriangle,
  Stethoscope,
  RefreshCw,
  Eye,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import api, { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import AuthImage from '../../components/AuthImage';
import {
  PageSkeleton,
  ErrorState,
  StatusBadge,
  MedicalDisclaimerBanner,
} from '../../components/CommonUI';

export default function ScanResultsPage() {
  const { id } = useParams();
  const { addToast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('side-by-side'); // side-by-side | overlay
  const [heatmapOpacity, setHeatmapOpacity] = useState(0.55);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [retryingAnalysis, setRetryingAnalysis] = useState(false);

  const loadScan = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/scans/${id}`);
      setData(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load scan details.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadScan();
  }, [id]);

  const handleRetryAnalysis = async () => {
    setRetryingAnalysis(true);
    try {
      await api.post(`/scans/${id}/analyze`);
      addToast('AI analysis completed.', 'success');
      await loadScan();
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Analysis failed.'), 'error');
      await loadScan();
    } finally {
      setRetryingAnalysis(false);
    }
  };

  const handleDownloadHeatmap = async () => {
    try {
      const res = await api.get(`/scans/${id}/image/overlay`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LungScope_GradCAM_${id}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Heatmap download failed.'), 'error');
    }
  };

  const handleGenerateAndDownloadPdf = async () => {
    setGeneratingPdf(true);
    try {
      const genRes = await api.post(`/reports/${id}/generate`);
      const reportId = genRes.data.data.report._id;
      const reportCode = genRes.data.data.report.reportCode;
      const dlRes = await api.get(`/reports/${reportId}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(dlRes.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LungScope_${reportCode}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('PDF report downloaded.', 'success');
      await loadScan();
    } catch (err) {
      addToast(getApiErrorMessage(err, 'PDF report generation failed.'), 'error');
    } finally {
      setGeneratingPdf(false);
    }
  };

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadScan} />;

  const { scan, doctorReviews = [] } = data;
  const hasHeatmap = Boolean(scan.heatmapStorageKey || scan.heatmapOverlayStorageKey);
  const chartData = (scan.findings || []).map((f) => ({
    name: f.name.replace('Pneumonia-related findings', 'Pneumonia'),
    score: f.score,
    flagged: f.flagged,
  }));

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-extrabold text-primary">AI Analysis Results</h1>
            <StatusBadge status={scan.analysisStatus} />
            {scan.isDemoResult && (
              <span className="inline-flex items-center rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-3 py-0.5 text-xs font-bold">
                DEMO MODE (Uncalibrated)
              </span>
            )}
          </div>
          <p className="text-sm text-muted mt-1">{scan.originalFileName}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {scan.analysisStatus !== 'completed' && (
            <button
              type="button"
              onClick={handleRetryAnalysis}
              disabled={retryingAnalysis}
              className="btn-secondary"
            >
              <RefreshCw className={`w-4 h-4 ${retryingAnalysis ? 'animate-spin' : ''}`} />
              {retryingAnalysis ? 'Running Analysis...' : 'Run AI Analysis'}
            </button>
          )}
          {scan.analysisStatus === 'completed' && (
            <button
              type="button"
              onClick={handleGenerateAndDownloadPdf}
              disabled={generatingPdf}
              className="btn-primary"
            >
              <FileText className="w-4 h-4" />
              {generatingPdf ? 'Generating PDF...' : 'Download PDF Report'}
            </button>
          )}
        </div>
      </div>

      {/* Scan Information Card */}
      <div className="card-medical p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
        <div>
          <p className="text-muted font-medium">Scan ID</p>
          <p className="font-mono font-semibold text-ink mt-0.5 truncate">{scan._id}</p>
        </div>
        <div>
          <p className="text-muted font-medium">Patient Reference</p>
          <p className="font-mono font-semibold text-ink mt-0.5">{scan.patientReference}</p>
        </div>
        <div>
          <p className="text-muted font-medium">Upload Date</p>
          <p className="font-semibold text-ink mt-0.5">{new Date(scan.uploadDate).toLocaleString()}</p>
        </div>
        <div>
          <p className="text-muted font-medium">Analysis Date</p>
          <p className="font-semibold text-ink mt-0.5">
            {scan.analysisDate ? new Date(scan.analysisDate).toLocaleString() : 'Pending'}
          </p>
        </div>
        <div>
          <p className="text-muted font-medium">Model Version</p>
          <p className="font-semibold text-ink mt-0.5">{scan.modelVersion || 'N/A'}</p>
        </div>
        <div>
          <p className="text-muted font-medium">Format / Dimensions</p>
          <p className="font-semibold text-ink mt-0.5">
            {scan.imageMetadata?.originalFormat || 'N/A'}{' '}
            {scan.imageMetadata?.width ? `(${scan.imageMetadata.width}×${scan.imageMetadata.height})` : ''}
          </p>
        </div>
      </div>

      {/* Error / Model Not Configured Notice */}
      {scan.analysisStatus !== 'completed' && scan.errorMessage && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-950">
            <p className="font-bold">Analysis Status: {scan.errorCode || scan.analysisStatus}</p>
            <p className="mt-1">{scan.errorMessage}</p>
          </div>
        </div>
      )}

      {/* B. Interactive X-ray & Grad-CAM Visualization */}
      <div className="card-medical p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-ink flex items-center gap-2">
              <Eye className="w-4 h-4 text-secondary" />
              Radiograph &amp; Explanatory Grad-CAM Visualization
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Explanatory heatmap only — NOT a clinically verified disease segmentation or proof of abnormality.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasHeatmap && (
              <>
                <button
                  type="button"
                  onClick={() => setViewMode('side-by-side')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    viewMode === 'side-by-side' ? 'bg-secondary text-white' : 'bg-slate-100 text-ink'
                  }`}
                >
                  Side-by-Side
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('overlay')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    viewMode === 'overlay' ? 'bg-secondary text-white' : 'bg-slate-100 text-ink'
                  }`}
                >
                  Interactive Overlay
                </button>
                <button type="button" onClick={handleDownloadHeatmap} className="btn-secondary px-3 py-1.5 text-xs">
                  <Download className="w-3.5 h-3.5" />
                  Heatmap
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
              aria-label="Reset zoom"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
              aria-label="Full screen preview"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {viewMode === 'overlay' && hasHeatmap ? (
          <div className="space-y-3">
            <div className="flex items-center gap-4 text-xs">
              <label htmlFor="opacity-slider" className="font-semibold text-ink">
                Heatmap Transparency: {Math.round(heatmapOpacity * 100)}%
              </label>
              <input
                id="opacity-slider"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={heatmapOpacity}
                onChange={(e) => setHeatmapOpacity(parseFloat(e.target.value))}
                className="w-48 accent-secondary"
              />
              {scan.heatmapTargetFinding && (
                <span className="text-muted">Target feature: {scan.heatmapTargetFinding}</span>
              )}
            </div>
            <div className="relative h-96 bg-slate-950 rounded-2xl overflow-hidden flex items-center justify-center">
              <div className="relative h-full w-full flex items-center justify-center overflow-auto">
                <div
                  className="relative transition-transform"
                  style={{ transform: `scale(${zoom})` }}
                >
                  <AuthImage
                    src={`/scans/${scan._id}/image/original`}
                    alt="Original Chest Radiograph"
                    className="max-h-96 object-contain"
                  />
                  {scan.heatmapStorageKey && (
                    <AuthImage
                      src={`/scans/${scan._id}/image/heatmap`}
                      alt="Grad-CAM Activation Map"
                      className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                      style={{ opacity: heatmapOpacity }}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className={`grid grid-cols-1 ${hasHeatmap ? 'md:grid-cols-2' : ''} gap-4`}>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted uppercase">Original Chest Radiograph</p>
              <div className="h-80 bg-slate-950 rounded-2xl overflow-hidden flex items-center justify-center">
                <AuthImage
                  src={`/scans/${scan._id}/image/original`}
                  alt="Original Chest Radiograph"
                  className="max-h-80 object-contain transition-transform"
                  style={{ transform: `scale(${zoom})` }}
                />
              </div>
            </div>
            {hasHeatmap && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted uppercase">
                  Explanatory Grad-CAM Overlay ({scan.heatmapTargetFinding || 'Top Finding'})
                </p>
                <div className="h-80 bg-slate-950 rounded-2xl overflow-hidden flex items-center justify-center">
                  <AuthImage
                    src={`/scans/${scan._id}/image/overlay`}
                    alt="Grad-CAM Overlay"
                    className="max-h-80 object-contain transition-transform"
                    style={{ transform: `scale(${zoom})` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* C. Prediction Results & Chart */}
      {scan.analysisStatus === 'completed' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 card-medical p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-ink">AI Model Prediction Scores</h2>
              <p className="text-xs text-muted mt-0.5">
                Raw model confidence scores (not calibrated disease probabilities). Requires clinical interpretation.
              </p>
            </div>
            <div className="space-y-3">
              {(scan.findings || []).map((f) => (
                <div key={f.name} className="rounded-xl border border-slate-200/80 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-ink">{f.name}</p>
                      <p className="text-xs text-muted">{f.interpretation}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-mono font-bold text-primary">
                        Model score: {Number(f.score).toFixed(2)}
                      </p>
                      <span
                        className={`inline-block mt-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          f.flagged ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {f.flagged ? 'Possible finding detected' : 'Not flagged by model'}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${f.flagged ? 'bg-amber-500' : 'bg-secondary'}`}
                      style={{ width: `${Math.round(f.score * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* D. Summary, Chart & Quality Warnings */}
          <div className="lg:col-span-5 space-y-6">
            <div className="card-medical p-6">
              <h2 className="text-base font-bold text-ink mb-3">Score Distribution</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData.slice(0, 8)} layout="vertical" margin={{ left: 10, right: 10 }}>
                    <XAxis type="number" domain={[0, 1]} tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" width={105} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => Number(v).toFixed(3)} />
                    <Bar dataKey="score" radius={[0, 6, 6, 0]}>
                      {chartData.slice(0, 8).map((entry) => (
                        <Cell key={entry.name} fill={entry.flagged ? '#F59E0B' : '#2563EB'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card-medical p-6 space-y-4 text-sm">
              <h2 className="text-base font-bold text-ink">Result Summary &amp; Quality Checks</h2>
              <div>
                <p className="text-xs font-semibold uppercase text-muted">Flagged Possible Findings</p>
                <p className="mt-1 text-ink font-medium">
                  {scan.summary?.flaggedFindings?.length
                    ? scan.summary.flaggedFindings.join(', ')
                    : 'No findings crossed the model threshold (does not rule out abnormality).'}
                </p>
              </div>

              {scan.summary?.qualityWarnings?.length > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-1">
                  <p className="font-bold">Image Quality Warnings</p>
                  {scan.summary.qualityWarnings.map((w) => (
                    <p key={w}>• {w}</p>
                  ))}
                </div>
              )}

              <div>
                <p className="text-xs font-semibold uppercase text-muted mb-1">Model Limitations</p>
                <ul className="text-xs text-muted space-y-1">
                  {(scan.summary?.limitations || []).map((lim) => (
                    <li key={lim}>• {lim}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Separate Clinician Review Section */}
      <div className="card-medical p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Stethoscope className="w-5 h-5 text-secondary" />
          <h2 className="text-base font-bold text-ink">Physician Review (Separate from AI Prediction)</h2>
        </div>
        {doctorReviews.length === 0 ? (
          <p className="text-sm text-muted">
            This scan has not yet been reviewed by an authorized physician.
          </p>
        ) : (
          <div className="space-y-3">
            {doctorReviews.map((rev) => (
              <div key={rev._id} className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-primary">
                    {rev.doctorId?.fullName || 'Verified Physician'}{' '}
                    {rev.doctorId?.doctorVerification?.specialty
                      ? `(${rev.doctorId.doctorVerification.specialty})`
                      : ''}
                  </span>
                  <span className="text-muted">{new Date(rev.reviewedAt).toLocaleString()}</span>
                </div>
                <p className="text-sm text-ink font-medium">{rev.humanInterpretation}</p>
                {rev.reviewNotes && <p className="text-xs text-muted">{rev.reviewNotes}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* E. Medical Disclaimer */}
      <MedicalDisclaimerBanner />

      {/* Fullscreen Modal */}
      {fullscreen && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 flex flex-col p-4">
          <div className="flex justify-between items-center text-white mb-4">
            <span className="text-sm font-semibold">{scan.originalFileName} — Fullscreen Inspection</span>
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center gap-6 overflow-auto">
            <AuthImage
              src={`/scans/${scan._id}/image/original`}
              alt="Fullscreen Original Radiograph"
              className="max-h-[82vh] object-contain"
            />
            {hasHeatmap && (
              <AuthImage
                src={`/scans/${scan._id}/image/overlay`}
                alt="Fullscreen Grad-CAM Overlay"
                className="max-h-[82vh] object-contain"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
