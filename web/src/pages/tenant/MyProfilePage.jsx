import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatINR, getInitials } from '../../lib/format';
import Badge from '../../components/Badge';
import { LoadingState } from '../../components/EmptyState';
import { IconUpload } from '../../components/Icons';

export default function MyProfilePage() {
  const { user, refreshMe } = useAuth();
  const { preference, setPreference, systemScheme } = useTheme();
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changing, setChanging] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/tenants/me');
      setProfile(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const uploadDoc = async (docType, file) => {
    if (!file || !profile) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.upload(`/api/tenants/${profile._id}/documents/${docType}`, fd);
      toast.success(res.message);
      setProfile((prev) => ({ ...prev, documents: res.data }));
      refreshMe();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setChanging(true);
    try {
      const res = await api.patch('/api/auth/change-password', { currentPassword, newPassword });
      toast.success(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setChanging(false);
    }
  };

  if (loading) return <LoadingState label="Loading your profile..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>My Profile &amp; Document Vault</h1>
          <p className="page-subtitle">Your tenancy details, KYC document vault, theme preference, and password settings.</p>
        </div>
      </div>

      <div className="dash-grid">
        <div className="flex-col gap-4">
          <div className="card">
            <div className="card-body flex items-center gap-4 wrap">
              <div className="avatar-circle lg">{getInitials(user?.name)}</div>
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800 }}>{user?.name}</h2>
                <div className="text-sm muted">{user?.email} · {user?.phone || 'No phone'}</div>
                {profile ? (
                  <div className="flex gap-2 wrap mt-2">
                    <Badge tone="accent">{profile.building?.name} · Unit {profile.room?.roomNumber}</Badge>
                    <Badge status={profile.status} />
                  </div>
                ) : null}
              </div>
            </div>
            {profile ? (
              <div className="card-body form-grid" style={{ borderTop: '1px solid var(--border)' }}>
                <div>
                  <div className="text-xs muted">Move-In Date</div>
                  <div className="font-semibold">{formatDate(profile.moveInDate)}</div>
                </div>
                <div>
                  <div className="text-xs muted">Monthly Base Rent</div>
                  <div className="font-semibold">{formatINR(profile.rentAmount)}</div>
                </div>
                <div>
                  <div className="text-xs muted">Security Deposit</div>
                  <div className="font-semibold">{formatINR(profile.securityDeposit)}</div>
                </div>
                <div>
                  <div className="text-xs muted">Emergency Contact</div>
                  <div className="font-semibold">
                    {profile.emergencyContact?.name || '—'} {profile.emergencyContact?.phone ? `(${profile.emergencyContact.phone})` : ''}
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {profile ? (
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Document Vault</div>
                  <div className="card-subtitle">Rent Agreement, ID proof &amp; Police Verification</div>
                </div>
                <Badge status={profile.documents?.policeVerification?.status || 'Pending'} />
              </div>
              <div className="card-body vault-grid">
                {[
                  { key: 'rentAgreement', label: 'Rent Agreement' },
                  { key: 'idProof', label: `ID Proof (${profile.idType || 'ID'})` },
                  { key: 'policeVerification', label: 'Police Verification' },
                ].map((doc) => {
                  const asset = profile.documents?.[doc.key];
                  return (
                    <div key={doc.key} className="vault-card">
                      <div className="font-semibold">{doc.label}</div>
                      {asset?.url ? (
                        <a href={asset.url} target="_blank" rel="noreferrer" className="text-sm">View File ↗</a>
                      ) : (
                        <span className="text-xs muted">Not uploaded</span>
                      )}
                      <label className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}>
                        <IconUpload size={14} /> Upload
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          hidden
                          onChange={(e) => uploadDoc(doc.key, e.target.files?.[0])}
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex-col gap-4">
          <div className="card">
            <div className="card-header">
              <div className="card-title">Change Password</div>
            </div>
            <form onSubmit={handlePasswordChange} className="card-body flex-col gap-3">
              <div className="form-field">
                <label className="form-label">Current Password</label>
                <input type="password" className="input" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="form-label">New Password</label>
                <input type="password" className="input" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary" disabled={changing}>
                {changing ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Appearance</div>
            </div>
            <div className="card-body">
              <div className="tabs">
                <button type="button" className={`tab-btn${preference === 'system' ? ' active' : ''}`} onClick={() => setPreference('system')}>
                  System ({systemScheme})
                </button>
                <button type="button" className={`tab-btn${preference === 'light' ? ' active' : ''}`} onClick={() => setPreference('light')}>
                  Light
                </button>
                <button type="button" className={`tab-btn${preference === 'dark' ? ' active' : ''}`} onClick={() => setPreference('dark')}>
                  Dark
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
