import React, { useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import api, { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.profile?.phone || '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.profile?.dateOfBirth || '');
  const [gender, setGender] = useState(user?.profile?.gender || '');
  const [bio, setBio] = useState(user?.profile?.bio || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/users/profile', {
        fullName,
        profile: { phone, dateOfBirth, gender, bio },
      });
      await refreshUser();
      addToast('Profile updated.', 'success');
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Failed to update profile.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-primary">Profile</h1>
        <p className="text-sm text-muted mt-0.5">Manage your personal and account verification details.</p>
      </div>

      <form onSubmit={handleSave} className="card-medical p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">Email</label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-muted"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">Date of Birth</label>
            <input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">Gender</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="">Prefer not to say</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Non-binary">Non-binary</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">Role &amp; Reference</label>
            <input
              type="text"
              disabled
              value={`${user?.role?.toUpperCase()} • ${user?.patientReference || 'N/A'}`}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-muted"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-ink mb-1.5">Notes / Bio</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
        </div>

        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>

      {user?.doctorVerification?.requestedDoctorAccess && (
        <div className="card-medical p-5 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold text-ink">
              Physician Verification Status:{' '}
              {user.doctorVerification.isVerified ? 'Verified' : 'Pending Administrator Approval'}
            </p>
            <p className="text-muted text-xs mt-1">
              License: {user.doctorVerification.licenseNumber || 'N/A'} • Specialty:{' '}
              {user.doctorVerification.specialty || 'N/A'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
