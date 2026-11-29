import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Key, Trash2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ConfirmDialog } from '../../components/CommonUI';

export default function SettingsPage() {
  const { logout } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      await api.put('/users/profile', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      addToast('Password updated successfully.', 'success');
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Failed to update password.'), 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await api.delete('/users/account');
      await logout();
      addToast('Your account and medical files have been deleted.', 'info');
      navigate('/');
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Account deletion failed.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-primary">Account Settings</h1>
        <p className="text-sm text-muted mt-0.5">Update security credentials or manage account removal.</p>
      </div>

      <form onSubmit={handlePasswordChange} className="card-medical p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Key className="w-5 h-5 text-secondary" />
          <h2 className="text-base font-bold text-ink">Change Password</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">New Password</label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              placeholder="Min 8 chars, 1 upper, 1 number"
            />
          </div>
        </div>
        <button type="submit" disabled={savingPwd} className="btn-primary">
          {savingPwd ? 'Updating...' : 'Update Password'}
        </button>
      </form>

      <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-6 space-y-3">
        <h2 className="text-base font-bold text-rose-950">Danger Zone — Delete Account</h2>
        <p className="text-sm text-rose-900">
          Deleting your account permanently removes your profile, uploaded X-ray images, Grad-CAM maps, and PDF
          reports from private storage.
        </p>
        <button
          type="button"
          onClick={() => setDeleteOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
        >
          <Trash2 className="w-4 h-4" />
          Delete My Account
        </button>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Permanently Delete Account"
        message="This action cannot be undone. All scans, heatmaps, and PDF reports will be permanently erased."
        confirmLabel="Yes, Delete Account"
        danger
        loading={deleting}
        onConfirm={handleDeleteAccount}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
