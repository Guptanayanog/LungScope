import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { PageSkeleton, ErrorState, StatusBadge } from '../../components/CommonUI';

export default function AdminScansPage() {
  const { addToast } = useToast();
  const [scans, setScans] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [sRes, uRes] = await Promise.all([
        api.get('/admin/scans', { params: { limit: 50 } }),
        api.get('/admin/users', { params: { role: 'doctor', limit: 100 } }),
      ]);
      setScans(sRes.data.data.scans || []);
      setDoctors(
        (uRes.data.data.users || []).filter((u) => u.doctorVerification?.isVerified)
      );
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAssignDoctor = async (scanId, doctorId) => {
    try {
      await api.put(`/admin/scans/${scanId}/assign-doctor`, {
        doctorId: doctorId || null,
      });
      addToast('Doctor assignment updated.', 'success');
      loadAll();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadAll} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-primary">Platform Scan Management</h1>
        <p className="text-sm text-muted mt-0.5">Monitor all uploaded scans and assign verified clinicians for review.</p>
      </div>

      <div className="card-medical overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-muted uppercase">
              <tr>
                <th className="px-5 py-3.5">Patient</th>
                <th className="px-5 py-3.5">File</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Assigned Doctor</th>
                <th className="px-5 py-3.5 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scans.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-ink">{s.userId?.fullName || 'User'}</p>
                    <p className="text-xs font-mono text-muted">{s.patientReference}</p>
                  </td>
                  <td className="px-5 py-3.5 text-ink">{s.originalFileName}</td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={s.analysisStatus} />
                  </td>
                  <td className="px-5 py-3.5">
                    <select
                      value={s.assignedDoctorId?._id || ''}
                      onChange={(e) => handleAssignDoctor(s._id, e.target.value)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                    >
                      <option value="">Unassigned</option>
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.fullName}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link to={`/dashboard/scans/${s._id}`} className="text-secondary font-semibold hover:underline">
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
