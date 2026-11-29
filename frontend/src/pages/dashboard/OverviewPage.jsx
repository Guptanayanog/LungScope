import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UploadCloud,
  FileCheck2,
  Clock,
  Activity,
  FileText,
  ArrowRight,
  ScanLine,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import {
  PageSkeleton,
  ErrorState,
  EmptyState,
  StatusBadge,
  MedicalDisclaimerBanner,
} from '../../components/CommonUI';

export default function OverviewPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/scans/stats');
      setStats(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard statistics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={fetchStats} />;

  const counts = stats?.counts || {
    totalScans: 0,
    completedAnalyses: 0,
    pendingAnalyses: 0,
    totalReports: 0,
  };

  const statCards = [
    { label: 'Total Scans', value: counts.totalScans, icon: ScanLine, color: 'text-secondary bg-blue-50' },
    {
      label: 'Completed Analyses',
      value: counts.completedAnalyses,
      icon: FileCheck2,
      color: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Pending / Queued',
      value: counts.pendingAnalyses,
      icon: Clock,
      color: 'text-amber-700 bg-amber-50',
    },
    {
      label: 'Generated Reports',
      value: counts.totalReports,
      icon: FileText,
      color: 'text-cyan-700 bg-cyan-50',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">
            Welcome, {user?.fullName}
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Patient Reference: <span className="font-mono font-semibold text-ink">{user?.patientReference || 'N/A'}</span>
          </p>
        </div>
        <Link to="/dashboard/analyze" className="btn-primary">
          <UploadCloud className="w-4 h-4" />
          New X-ray Analysis
        </Link>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card-medical p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">{card.label}</p>
                <p className="text-3xl font-extrabold text-primary mt-1">{card.value}</p>
              </div>
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Chart + Recent Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-medical p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-ink">Analysis History</h2>
              <p className="text-xs text-muted">Uploaded vs. completed scans over time</p>
            </div>
            <Activity className="w-5 h-5 text-secondary" />
          </div>
          {!stats?.history?.length ? (
            <div className="h-56 flex items-center justify-center text-sm text-muted">
              No scan activity recorded yet. Upload your first chest X-ray to begin.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Uploaded"
                    stroke="#2563EB"
                    fill="#DBEAFE"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="completed"
                    name="Completed"
                    stroke="#06B6D4"
                    fill="#CFFAFE"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card-medical p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-ink">Recent Reports</h2>
            <Link to="/dashboard/reports" className="text-xs font-semibold text-secondary hover:underline">
              View all
            </Link>
          </div>
          {!stats?.recentReports?.length ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <FileText className="w-8 h-8 text-slate-300 mb-2" />
              <p className="text-sm text-muted">No PDF reports generated yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {stats.recentReports.map((r) => (
                <div
                  key={r._id}
                  className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink">{r.reportCode}</p>
                    <p className="text-xs text-muted truncate">
                      {r.scanId?.originalFileName || 'Chest Radiograph'}
                    </p>
                  </div>
                  <Link
                    to={`/dashboard/scans/${r.scanId?._id || r.scanId}`}
                    className="text-xs font-semibold text-secondary hover:underline shrink-0"
                  >
                    Open
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Scans */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-ink">Recent Scans</h2>
          <Link to="/dashboard/scans" className="text-sm font-semibold text-secondary hover:underline">
            View scan history &rarr;
          </Link>
        </div>

        {!stats?.recentScans?.length ? (
          <EmptyState
            icon={UploadCloud}
            title="No chest X-rays uploaded yet"
            description="Upload a JPG, PNG, or DICOM chest radiograph to receive AI-assisted decision-support scores and Grad-CAM visual explanations."
            action={
              <Link to="/dashboard/analyze" className="btn-primary">
                Upload First X-ray
              </Link>
            }
          />
        ) : (
          <div className="card-medical overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-muted uppercase">
                  <tr>
                    <th className="px-5 py-3.5">File</th>
                    <th className="px-5 py-3.5">Uploaded</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Flagged Findings</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.recentScans.map((scan) => (
                    <tr key={scan._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-medium text-ink">{scan.originalFileName}</td>
                      <td className="px-5 py-3.5 text-muted">
                        {new Date(scan.uploadDate).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={scan.analysisStatus} />
                      </td>
                      <td className="px-5 py-3.5 text-muted">
                        {scan.analysisStatus === 'completed'
                          ? scan.summary?.flaggedFindings?.length
                            ? scan.summary.flaggedFindings.join(', ')
                            : 'None flagged'
                          : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          to={`/dashboard/scans/${scan._id}`}
                          className="inline-flex items-center gap-1 text-secondary font-semibold hover:underline"
                        >
                          Inspect <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <MedicalDisclaimerBanner compact />
    </div>
  );
}
