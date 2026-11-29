import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Stethoscope, Users, ClipboardCheck, ArrowRight } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { PageSkeleton, ErrorState, EmptyState, StatusBadge } from '../../components/CommonUI';

export default function DoctorDashboardPage() {
  const { user } = useAuth();
  const [patients, setPatients] = useState([]);
  const [scans, setScans] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDoctorPortal = async () => {
    setLoading(true);
    setError('');
    try {
      const [pRes, sRes, rRes] = await Promise.all([
        api.get('/doctor/patients'),
        api.get('/doctor/scans'),
        api.get('/doctor/reviews'),
      ]);
      setPatients(pRes.data.data.patients || []);
      setScans(sRes.data.data.scans || []);
      setReviews(rRes.data.data.reviews || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load doctor dashboard.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoctorPortal();
  }, []);

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadDoctorPortal} />;

  return (
    <div className="space-y-6">
      <div className="card-medical p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-secondary flex items-center justify-center">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-primary">Clinician Review Portal</h1>
            <p className="text-sm text-muted">
              {user?.fullName} • {user?.doctorVerification?.specialty || 'Verified Physician'} •{' '}
              {user?.doctorVerification?.institution || 'LungScope Clinical Network'}
            </p>
          </div>
        </div>
        <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
          Verified Clinician
        </span>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-medical p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-muted">Authorized Patients</p>
            <p className="text-3xl font-extrabold text-primary mt-1">{patients.length}</p>
          </div>
          <Users className="w-6 h-6 text-secondary" />
        </div>
        <div className="card-medical p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-muted">Assigned Scans</p>
            <p className="text-3xl font-extrabold text-primary mt-1">{scans.length}</p>
          </div>
          <Stethoscope className="w-6 h-6 text-secondary" />
        </div>
        <div className="card-medical p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-muted">Reviews Completed</p>
            <p className="text-3xl font-extrabold text-primary mt-1">{reviews.length}</p>
          </div>
          <ClipboardCheck className="w-6 h-6 text-emerald-600" />
        </div>
      </div>

      {/* Assigned Scans Queue */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-ink">Assigned Scans for Clinical Interpretation</h2>
        {scans.length === 0 ? (
          <EmptyState
            icon={Stethoscope}
            title="No scans assigned yet"
            description="An administrator assigns patient studies to verified physicians for independent human review."
          />
        ) : (
          <div className="card-medical overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-muted uppercase">
                  <tr>
                    <th className="px-5 py-3.5">Patient Ref</th>
                    <th className="px-5 py-3.5">File</th>
                    <th className="px-5 py-3.5">AI Status</th>
                    <th className="px-5 py-3.5">Clinician Review</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scans.map((s) => (
                    <tr key={s._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-ink">
                        {s.patientReference}
                      </td>
                      <td className="px-5 py-3.5 text-ink">{s.originalFileName}</td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={s.analysisStatus} />
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        {s.latestReview ? (
                          <span className="text-emerald-700 font-semibold capitalize">
                            {s.latestReview.reviewStatus.replace('_', ' ')}
                          </span>
                        ) : (
                          <span className="text-amber-700 font-semibold">Pending Review</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          to={`/doctor/review/${s._id}`}
                          className="inline-flex items-center gap-1 text-secondary font-semibold hover:underline"
                        >
                          Review <ArrowRight className="w-3.5 h-3.5" />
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

      {/* Authorized Patients & Review History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-medical p-6 space-y-3">
          <h2 className="text-base font-bold text-ink">Authorized Patients</h2>
          {patients.length === 0 ? (
            <p className="text-sm text-muted">No authorized patients assigned.</p>
          ) : (
            <div className="space-y-2.5">
              {patients.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 p-3 flex items-center justify-between text-sm"
                >
                  <div>
                    <p className="font-semibold text-ink">{p.fullName}</p>
                    <p className="text-xs text-muted font-mono">{p.patientReference}</p>
                  </div>
                  <span className="text-xs font-semibold text-secondary">
                    {p.assignedScanCount} scan(s)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-medical p-6 space-y-3">
          <h2 className="text-base font-bold text-ink">Recent Review History</h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-muted">No reviews submitted yet.</p>
          ) : (
            <div className="space-y-2.5">
              {reviews.slice(0, 6).map((r) => (
                <div key={r._id} className="rounded-xl border border-slate-200 p-3 space-y-1 text-xs">
                  <div className="flex justify-between font-semibold text-ink">
                    <span>{r.scanId?.originalFileName || 'Scan'}</span>
                    <span className="text-muted">{new Date(r.reviewedAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-muted line-clamp-2">{r.humanInterpretation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
