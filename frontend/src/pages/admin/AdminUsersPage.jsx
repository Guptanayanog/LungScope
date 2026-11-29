import React, { useEffect, useState } from 'react';
import { CheckCircle2, Ban, ShieldCheck } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { PageSkeleton, ErrorState } from '../../components/CommonUI';

export default function AdminUsersPage() {
  const { addToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/users', { params: { limit: 50 } });
      setUsers(res.data.data.users || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleToggleStatus = async (user) => {
    const nextStatus = user.accountStatus === 'suspended' ? 'active' : 'suspended';
    try {
      await api.put(`/admin/users/${user.id}/status`, { accountStatus: nextStatus });
      addToast(`User status updated to ${nextStatus}.`, 'success');
      loadUsers();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleRoleUpdate = async (userId, role, verifyDoctor = false) => {
    try {
      await api.put(`/admin/users/${userId}/role`, { role, verifyDoctor });
      addToast('User role updated.', 'success');
      loadUsers();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadUsers} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-primary">User &amp; Physician Management</h1>
        <p className="text-sm text-muted mt-0.5">Verify physician applications, assign roles, and manage account status.</p>
      </div>

      <div className="card-medical overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-muted uppercase">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Physician Verification</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-ink">{u.fullName}</p>
                    <p className="text-xs text-muted">{u.email}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleUpdate(u.id, e.target.value, e.target.value === 'doctor')}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs bg-white capitalize"
                    >
                      <option value="patient">patient</option>
                      <option value="doctor">doctor</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="px-5 py-3.5 text-xs">
                    {u.doctorVerification?.isVerified ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <ShieldCheck className="w-4 h-4" /> Verified ({u.doctorVerification.licenseNumber || 'N/A'})
                      </span>
                    ) : u.doctorVerification?.requestedDoctorAccess ? (
                      <div className="flex items-center gap-2">
                        <span className="text-amber-700 font-semibold">
                          Pending ({u.doctorVerification.licenseNumber})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRoleUpdate(u.id, 'doctor', true)}
                          className="rounded-lg bg-secondary text-white px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Approve Doctor
                        </button>
                      </div>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        u.accountStatus === 'active'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {u.accountStatus}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(u)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      {u.accountStatus === 'suspended' ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Activate
                        </>
                      ) : (
                        <>
                          <Ban className="w-3.5 h-3.5 text-rose-600" /> Suspend
                        </>
                      )}
                    </button>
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
