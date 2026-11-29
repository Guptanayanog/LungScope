import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, ScanLine, CheckCircle2, Clock, AlertTriangle, Server, Save } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { PageSkeleton, ErrorState } from '../../components/CommonUI';

export default function AdminDashboardPage() {
  const { addToast } = useToast();
  const [dash, setDash] = useState(null);
  const [health, setHealth] = useState(null);
  const [modelVersion, setModelVersion] = useState('1.0.0');
  const [allowUploads, setAllowUploads] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAdmin = async () => {
    setLoading(true);
    setError('');
    try {
      const [dRes, hRes] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/admin/system-health'),
      ]);
      setDash(dRes.data.data);
      setHealth(hRes.data.data);
      setModelVersion(hRes.data.data.config?.activeModelVersion || '1.0.0');
      setAllowUploads(hRes.data.data.config?.allowAnalysisUploads ?? true);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load admin dashboard.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    try {
      await api.put('/admin/config', {
        activeModelVersion: modelVersion,
        allowAnalysisUploads: allowUploads,
      });
      addToast('System configuration updated.', 'success');
      loadAdmin();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadAdmin} />;

  const c = dash.counts;
  const ai = health.aiService;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">Administrator Dashboard</h1>
          <p className="text-sm text-muted mt-0.5">Platform health, AI model availability, and clinical governance.</p>
        </div>
        <div className="flex gap-3">
          <Link to="/admin/users" className="btn-secondary text-xs">
            Manage Users ({c.pendingDoctors} pending doctors)
          </Link>
          <Link to="/admin/audit-logs" className="btn-primary text-xs">
            View Audit Logs
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Users', value: c.totalUsers, icon: Users, cls: 'text-secondary bg-blue-50' },
          { label: 'Total Scans', value: c.totalScans, icon: ScanLine, cls: 'text-primary bg-slate-100' },
          { label: 'Completed', value: c.completedAnalyses, icon: CheckCircle2, cls: 'text-emerald-700 bg-emerald-50' },
          { label: 'Pending', value: c.pendingAnalyses, icon: Clock, cls: 'text-amber-700 bg-amber-50' },
          { label: 'Failed / Unconfig', value: c.failedAnalyses, icon: AlertTriangle, cls: 'text-rose-700 bg-rose-50' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card-medical p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase text-muted">{card.label}</p>
                <p className="text-2xl font-extrabold text-primary mt-1">{card.value}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.cls}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* System Health + Model Config */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-medical p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-secondary" />
            <h2 className="text-base font-bold text-ink">System &amp; AI Service Health</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-muted">Node Backend</p>
              <p className="font-bold text-emerald-700 mt-1">{health.backend.status}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-muted">MongoDB</p>
              <p className="font-bold text-emerald-700 mt-1">{health.database.status}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-muted">Python AI Service</p>
              <p className="font-bold text-primary mt-1">{ai.status}</p>
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs space-y-1">
            <p>
              <span className="font-semibold text-ink">Model Loaded:</span> {ai.model_loaded ? 'Yes' : 'No'}
            </p>
            <p>
              <span className="font-semibold text-ink">Demo Mode:</span> {ai.is_demo_mode ? 'Enabled' : 'Disabled'}
            </p>
            <p>
              <span className="font-semibold text-ink">Dataset Info:</span> {ai.dataset_info || 'N/A'}
            </p>
            {ai.setup_instructions && <p className="text-amber-800 mt-2">{ai.setup_instructions}</p>}
          </div>
        </div>

        <form onSubmit={handleSaveConfig} className="card-medical p-6 space-y-4">
          <h2 className="text-base font-bold text-ink">Model &amp; Platform Configuration</h2>
          <div>
            <label className="block text-sm font-medium text-ink mb-1">Active Model Version Label</label>
            <input
              type="text"
              value={modelVersion}
              onChange={(e) => setModelVersion(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={allowUploads}
              onChange={(e) => setAllowUploads(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Allow new radiograph uploads for analysis</span>
          </label>
          <button type="submit" className="btn-primary">
            <Save className="w-4 h-4" />
            Save Configuration
          </button>
        </form>
      </div>

      {/* Recent System / Analysis Errors */}
      <div className="card-medical p-6 space-y-3">
        <h2 className="text-base font-bold text-ink">Recent Analysis &amp; Model Configuration Errors</h2>
        {dash.recentErrors.length === 0 ? (
          <p className="text-sm text-muted">No recent analysis failures recorded.</p>
        ) : (
          <div className="space-y-2">
            {dash.recentErrors.map((err) => (
              <div key={err._id} className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-xs">
                <div className="flex justify-between font-semibold text-rose-950">
                  <span>
                    {err.originalFileName} ({err.errorCode})
                  </span>
                  <span>{new Date(err.updatedAt).toLocaleString()}</span>
                </div>
                <p className="text-rose-800 mt-1">{err.errorMessage}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
