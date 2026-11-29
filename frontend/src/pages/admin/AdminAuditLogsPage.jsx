import React, { useEffect, useState } from 'react';
import api, { getApiErrorMessage } from '../../services/api';
import { PageSkeleton, ErrorState } from '../../components/CommonUI';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [outcome, setOutcome] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/audit-logs', { params: { outcome, limit: 50 } });
      setLogs(res.data.data.logs || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [outcome]);

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadLogs} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">Security &amp; Activity Audit Logs</h1>
          <p className="text-sm text-muted mt-0.5">Immutable record of authentication, scan access, and admin actions.</p>
        </div>
        <select
          value={outcome}
          onChange={(e) => setOutcome(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
        >
          <option value="all">All Outcomes</option>
          <option value="success">Success</option>
          <option value="failure">Failure</option>
          <option value="denied">Denied</option>
        </select>
      </div>

      <div className="card-medical overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-muted uppercase">
              <tr>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Resource</th>
                <th className="px-5 py-3">Outcome</th>
                <th className="px-5 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log._id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 text-muted whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="px-5 py-3 text-ink">
                    {log.actorId?.email || log.actorRole}
                  </td>
                  <td className="px-5 py-3 font-mono font-semibold text-primary">{log.action}</td>
                  <td className="px-5 py-3 text-muted">{log.resourceType}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 font-semibold ${
                        log.outcome === 'success'
                          ? 'bg-emerald-50 text-emerald-700'
                          : log.outcome === 'denied'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {log.outcome}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-muted">{log.details || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
