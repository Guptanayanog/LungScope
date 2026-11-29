import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { PageSkeleton, ErrorState, EmptyState } from '../../components/CommonUI';

export default function ReportsPage() {
  const { addToast } = useToast();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports');
      setReports(res.data.data.reports);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load reports.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleDownload = async (report) => {
    try {
      const res = await api.get(`/reports/${report._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LungScope_${report.reportCode}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Download failed.'), 'error');
    }
  };

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadReports} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-primary">Analysis PDF Reports</h1>
        <p className="text-sm text-muted mt-0.5">Download structured reports generated from completed scans.</p>
      </div>

      {reports.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No PDF reports generated yet"
          description="Open any completed AI scan result and click 'Download PDF Report' to generate a structured document."
          action={
            <Link to="/dashboard/scans" className="btn-primary">
              Go to My Scans
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reports.map((rep) => (
            <div key={rep._id} className="card-medical p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-bold text-primary">{rep.reportCode}</p>
                <p className="text-xs text-ink mt-0.5 truncate">
                  Scan: {rep.scanId?.originalFileName || 'Chest Radiograph'}
                </p>
                <p className="text-xs text-muted mt-1">
                  Generated: {new Date(rep.generatedAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDownload(rep)}
                className="btn-secondary shrink-0 text-xs"
              >
                <Download className="w-4 h-4" />
                Download PDF
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
