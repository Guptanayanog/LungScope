import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Trash2, Eye, FileText, UploadCloud } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import {
  PageSkeleton,
  ErrorState,
  EmptyState,
  StatusBadge,
  ConfirmDialog,
} from '../../components/CommonUI';

export default function MyScansPage() {
  const { addToast } = useToast();
  const [scans, setScans] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('newest');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchScans = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/scans', {
        params: { page, limit: 10, search, status, sort, fromDate, toDate },
      });
      setScans(res.data.data.scans);
      setPagination(res.data.data.pagination);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to fetch scan history.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScans();
  }, [page, status, sort]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchScans();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/scans/${deleteTarget._id}`);
      addToast('Scan deleted.', 'success');
      setDeleteTarget(null);
      fetchScans();
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Failed to delete scan.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleQuickReport = async (scanId) => {
    try {
      const gen = await api.post(`/reports/${scanId}/generate`);
      const reportId = gen.data.data.report._id;
      const reportCode = gen.data.data.report.reportCode;
      const dl = await api.get(`/reports/${reportId}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(dl.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LungScope_${reportCode}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('PDF report downloaded.', 'success');
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to download report.'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">My Scans</h1>
          <p className="text-sm text-muted mt-0.5">Search, filter, inspect, and export your chest radiographs.</p>
        </div>
        <Link to="/dashboard/analyze" className="btn-primary">
          <UploadCloud className="w-4 h-4" />
          Upload Scan
        </Link>
      </div>

      {/* Filters */}
      <form onSubmit={handleSearchSubmit} className="card-medical p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search filename or patient ref..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="completed">Completed</option>
          <option value="uploaded">Uploaded</option>
          <option value="failed">Failed</option>
          <option value="model_not_configured">Model Not Configured</option>
        </select>
        <select
          value={sort}
          onChange={(e) => {
            setPage(1);
            setSort(e.target.value);
          }}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          aria-label="From date"
        />
        <div className="flex gap-2">
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            aria-label="To date"
          />
          <button type="submit" className="btn-secondary px-3 py-2 text-xs">
            Filter
          </button>
        </div>
      </form>

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchScans} />
      ) : scans.length === 0 ? (
        <EmptyState
          title="No matching scans found"
          description="Try adjusting your search or date filters, or upload a new chest X-ray."
        />
      ) : (
        <div className="card-medical overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-muted uppercase">
                <tr>
                  <th className="px-5 py-3.5">Filename</th>
                  <th className="px-5 py-3.5">Upload Date</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Flagged</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scans.map((scan) => (
                  <tr key={scan._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-medium text-ink">{scan.originalFileName}</td>
                    <td className="px-5 py-3.5 text-muted">
                      {new Date(scan.uploadDate).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={scan.analysisStatus} />
                    </td>
                    <td className="px-5 py-3.5 text-muted">
                      {scan.summary?.flaggedFindings?.length || 0}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/dashboard/scans/${scan._id}`}
                          className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-ink"
                          title="View Scan"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        {scan.analysisStatus === 'completed' && (
                          <button
                            type="button"
                            onClick={() => handleQuickReport(scan._id)}
                            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-secondary"
                            title="Download PDF Report"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(scan)}
                          className="p-2 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-600"
                          title="Delete Scan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-muted">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Scan Record"
        message={`Permanently delete "${deleteTarget?.originalFileName}" and its associated heatmaps and reports?`}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
