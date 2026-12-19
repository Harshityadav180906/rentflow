import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { ID_TYPES, POLICE_STATUSES } from '../../lib/constants';
import { formatDate, formatINR } from '../../lib/format';
import Modal from '../../components/Modal';
import Badge from '../../components/Badge';
import { EmptyState, LoadingState } from '../../components/EmptyState';
import { IconPlus, IconUpload, IconUsers } from '../../components/Icons';

const CREATE_INIT = {
  name: '',
  email: '',
  phone: '',
  password: '',
  roomId: '',
  moveInDate: new Date().toISOString().slice(0, 10),
  rentAmount: '',
  securityDeposit: '',
  dueDay: 5,
  idType: 'Aadhaar',
  idNumber: '',
  emergencyContact: { name: '', relation: '', phone: '' },
};

export default function TenantsPage() {
  const toast = useToast();
  const [tenants, setTenants] = useState([]);
  const [vacantRooms, setVacantRooms] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(CREATE_INIT);
  const [saving, setSaving] = useState(false);

  const [vaultTenant, setVaultTenant] = useState(null);
  const [policeStatus, setPoliceStatus] = useState('Pending');
  const [policeRemarks, setPoliceRemarks] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, rRes] = await Promise.all([
        api.get('/api/tenants', { search, status: statusFilter, limit: 50 }),
        api.get('/api/rooms', { status: 'Vacant' }),
      ]);
      setTenants(tRes.data || []);
      setVacantRooms(rRes.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRoomPick = (roomId) => {
    const room = vacantRooms.find((r) => r._id === roomId);
    setForm((prev) => ({
      ...prev,
      roomId,
      rentAmount: room ? room.baseRent : prev.rentAmount,
      securityDeposit: room ? room.securityDeposit : prev.securityDeposit,
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/api/tenants', {
        ...form,
        rentAmount: Number(form.rentAmount),
        securityDeposit: Number(form.securityDeposit || 0),
        dueDay: Number(form.dueDay || 5),
      });
      toast.success(res.message);
      setCreateOpen(false);
      setForm(CREATE_INIT);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openVault = (tenant) => {
    setVaultTenant(tenant);
    setPoliceStatus(tenant.documents?.policeVerification?.status || 'Pending');
    setPoliceRemarks(tenant.documents?.policeVerification?.remarks || '');
  };

  const uploadDoc = async (docType, file) => {
    if (!file || !vaultTenant) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.upload(`/api/tenants/${vaultTenant._id}/documents/${docType}`, fd);
      toast.success(res.message);
      setVaultTenant((prev) => ({ ...prev, documents: res.data }));
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const savePoliceStatus = async () => {
    if (!vaultTenant) return;
    try {
      const res = await api.patch(`/api/tenants/${vaultTenant._id}/police-verification`, {
        status: policeStatus,
        remarks: policeRemarks,
      });
      toast.success(res.message);
      setVaultTenant((prev) => ({
        ...prev,
        documents: { ...prev.documents, policeVerification: res.data },
      }));
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleMoveOut = async (tenant) => {
    if (!window.confirm(`Mark ${tenant.user?.name} as Moved Out and vacate Room ${tenant.room?.roomNumber}?`)) return;
    try {
      const res = await api.delete(`/api/tenants/${tenant._id}`);
      toast.success(res.message);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Tenants &amp; Document Vault</h1>
          <p className="page-subtitle">Create tenant accounts, assign rooms, manage rent terms, and verify KYC documents.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <IconPlus size={16} /> Add Tenant
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="toolbar">
            <input
              className="input search-input"
              placeholder="Search name, email, phone, room..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="Active">Active</option>
              <option value="NoticePeriod">Notice Period</option>
              <option value="MovedOut">Moved Out</option>
            </select>
          </div>
          <span className="text-xs muted">{tenants.length} tenant(s) · {vacantRooms.length} vacant unit(s)</span>
        </div>

        {loading ? (
          <LoadingState label="Loading tenants..." />
        ) : tenants.length === 0 ? (
          <EmptyState
            icon={<IconUsers size={24} />}
            title="No tenants found"
            description="Add a tenant and assign them to any vacant unit."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tenant</th>
                  <th>Assigned Unit</th>
                  <th>Rent / Deposit</th>
                  <th>Move-In / Due</th>
                  <th>Police Verif.</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((t) => (
                  <tr key={t._id}>
                    <td>
                      <div className="cell-title">{t.user?.name}</div>
                      <div className="cell-sub">{t.user?.email} · {t.user?.phone || '—'}</div>
                    </td>
                    <td>
                      <div className="cell-title">Unit {t.room?.roomNumber || '—'}</div>
                      <div className="cell-sub">{t.building?.name} · {t.floor?.label}</div>
                    </td>
                    <td>
                      <div className="font-semibold">{formatINR(t.rentAmount)}/mo</div>
                      <div className="cell-sub">Deposit: {formatINR(t.securityDeposit)}</div>
                    </td>
                    <td>
                      <div>{formatDate(t.moveInDate)}</div>
                      <div className="cell-sub">Due day: {t.dueDay}</div>
                    </td>
                    <td><Badge status={t.documents?.policeVerification?.status || 'Pending'} /></td>
                    <td><Badge status={t.status} /></td>
                    <td className="text-right">
                      <div className="flex gap-1" style={{ justifyContent: 'flex-end' }}>
                        <button type="button" className="btn btn-secondary btn-xs" onClick={() => openVault(t)}>
                          Vault
                        </button>
                        {t.status !== 'MovedOut' ? (
                          <button type="button" className="btn btn-ghost btn-xs" onClick={() => handleMoveOut(t)}>
                            Move Out
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Tenant Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Tenant & Assign Unit"
        wide
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" form="tenant-form" className="btn btn-primary" disabled={saving || !vacantRooms.length}>
              {saving ? 'Creating...' : 'Create Tenant Account'}
            </button>
          </>
        }
      >
        {!vacantRooms.length ? (
          <div className="alert alert-warning mb-4">
            No vacant rooms available. Add or vacate a room in Properties first.
          </div>
        ) : null}
        <form id="tenant-form" onSubmit={handleCreate} className="form-grid">
          <div className="form-field">
            <label className="form-label">Full Name</label>
            <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Email (Login ID)</label>
            <input type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Phone Number</label>
            <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Initial Password</label>
            <input type="text" className="input" required minLength={6} placeholder="Tenant@12345" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div className="form-field full">
            <label className="form-label">Assign Vacant Room / Flat</label>
            <select className="select" required value={form.roomId} onChange={(e) => handleRoomPick(e.target.value)}>
              <option value="">Select unit...</option>
              {vacantRooms.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.building?.name} · Unit {r.roomNumber} ({r.type}) — {formatINR(r.baseRent)}/mo
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Monthly Rent (₹)</label>
            <input type="number" min="0" className="input" required value={form.rentAmount} onChange={(e) => setForm({ ...form, rentAmount: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Security Deposit (₹)</label>
            <input type="number" min="0" className="input" value={form.securityDeposit} onChange={(e) => setForm({ ...form, securityDeposit: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Move-In Date</label>
            <input type="date" className="input" value={form.moveInDate} onChange={(e) => setForm({ ...form, moveInDate: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Monthly Due Day (1–28)</label>
            <input type="number" min="1" max="28" className="input" value={form.dueDay} onChange={(e) => setForm({ ...form, dueDay: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">ID Type</label>
            <select className="select" value={form.idType} onChange={(e) => setForm({ ...form, idType: e.target.value })}>
              {ID_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">ID Number (masked ok)</label>
            <input className="input" value={form.idNumber} onChange={(e) => setForm({ ...form, idNumber: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Emergency Contact Name</label>
            <input className="input" value={form.emergencyContact.name} onChange={(e) => setForm({ ...form, emergencyContact: { ...form.emergencyContact, name: e.target.value } })} />
          </div>
          <div className="form-field">
            <label className="form-label">Emergency Contact Phone</label>
            <input className="input" value={form.emergencyContact.phone} onChange={(e) => setForm({ ...form, emergencyContact: { ...form.emergencyContact, phone: e.target.value } })} />
          </div>
        </form>
      </Modal>

      {/* Document Vault Modal */}
      <Modal
        open={Boolean(vaultTenant)}
        onClose={() => setVaultTenant(null)}
        title={vaultTenant ? `Document Vault · ${vaultTenant.user?.name}` : 'Document Vault'}
        wide
      >
        {vaultTenant ? (
          <div className="flex-col gap-4">
            <div className="vault-grid">
              {[
                { key: 'rentAgreement', label: 'Rent Agreement' },
                { key: 'idProof', label: `ID Proof (${vaultTenant.idType || 'ID'})` },
                { key: 'policeVerification', label: 'Police Verification Form' },
              ].map((doc) => {
                const asset = vaultTenant.documents?.[doc.key];
                return (
                  <div key={doc.key} className="vault-card">
                    <div className="font-semibold">{doc.label}</div>
                    {asset?.url ? (
                      <a href={asset.url} target="_blank" rel="noreferrer" className="text-sm">
                        View Uploaded File ↗
                      </a>
                    ) : (
                      <span className="text-xs muted">Not uploaded yet</span>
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

            <div className="card" style={{ background: 'var(--bg-surface-2)' }}>
              <div className="card-body">
                <div className="font-semibold mb-2">Update Police Verification Status</div>
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label">Status</label>
                    <select className="select" value={policeStatus} onChange={(e) => setPoliceStatus(e.target.value)}>
                      {POLICE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="form-label">Remarks</label>
                    <input className="input" placeholder="Verification ref or notes" value={policeRemarks} onChange={(e) => setPoliceRemarks(e.target.value)} />
                  </div>
                </div>
                <button type="button" className="btn btn-primary btn-sm mt-3" onClick={savePoliceStatus}>
                  Save Verification Status
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
