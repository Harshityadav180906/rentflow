import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { LoadingState } from '../../components/EmptyState';
import { IconUpload } from '../../components/Icons';

export default function SettingsPage() {
  const { preference, setPreference, systemScheme } = useTheme();
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/api/settings')
      .then((res) => setForm(res.data))
      .catch((err) => toast.error(err.message));
  }, [toast]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.patch('/api/settings', {
        propertyBrandName: form.propertyBrandName,
        landlordName: form.landlordName,
        landlordEmail: form.landlordEmail,
        landlordPhone: form.landlordPhone,
        landlordAddress: form.landlordAddress,
        upiId: form.upiId,
        upiPayeeName: form.upiPayeeName,
        defaultElectricityRate: Number(form.defaultElectricityRate),
        defaultWaterRate: Number(form.defaultWaterRate),
        defaultDueDay: Number(form.defaultDueDay),
        receiptPrefix: form.receiptPrefix,
        receiptTerms: form.receiptTerms,
        lateFee: {
          enabled: Boolean(form.lateFee?.enabled),
          type: form.lateFee?.type || 'flat',
          amount: Number(form.lateFee?.amount || 0),
          graceDays: Number(form.lateFee?.graceDays || 0),
        },
      });
      setForm(res.data);
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const uploadQr = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('qr', file);
    try {
      const res = await api.upload('/api/settings/upi-qr', fd);
      setForm(res.data);
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!form) return <LoadingState label="Loading settings..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Property, Billing &amp; UPI Settings</h1>
          <p className="page-subtitle">Configure UPI QR details shown to tenants, default utility rates, late fees, and theme.</p>
        </div>
      </div>

      <div className="dash-grid">
        <form onSubmit={handleSave} className="card">
          <div className="card-header">
            <div className="card-title">General, UPI &amp; Late Fee Config</div>
          </div>
          <div className="card-body form-grid">
            <div className="form-field">
              <label className="form-label">Property Brand Name</label>
              <input className="input" value={form.propertyBrandName || ''} onChange={(e) => setForm({ ...form, propertyBrandName: e.target.value })} />
            </div>
            <div className="form-field">
              <label className="form-label">Receipt Prefix</label>
              <input className="input mono" maxLength={8} value={form.receiptPrefix || 'RF'} onChange={(e) => setForm({ ...form, receiptPrefix: e.target.value.toUpperCase() })} />
            </div>
            <div className="form-field">
              <label className="form-label">Landlord Name</label>
              <input className="input" value={form.landlordName || ''} onChange={(e) => setForm({ ...form, landlordName: e.target.value })} />
            </div>
            <div className="form-field">
              <label className="form-label">Landlord Phone</label>
              <input className="input" value={form.landlordPhone || ''} onChange={(e) => setForm({ ...form, landlordPhone: e.target.value })} />
            </div>
            <div className="form-field full">
              <label className="form-label">Landlord Email</label>
              <input type="email" className="input" value={form.landlordEmail || ''} onChange={(e) => setForm({ ...form, landlordEmail: e.target.value })} />
            </div>
            <div className="form-field full">
              <label className="form-label">Landlord / Office Address (printed on PDF receipts)</label>
              <input className="input" value={form.landlordAddress || ''} onChange={(e) => setForm({ ...form, landlordAddress: e.target.value })} />
            </div>
            <div className="form-field">
              <label className="form-label">UPI ID</label>
              <input className="input mono" value={form.upiId || ''} onChange={(e) => setForm({ ...form, upiId: e.target.value })} />
            </div>
            <div className="form-field">
              <label className="form-label">UPI Payee Name</label>
              <input className="input" value={form.upiPayeeName || ''} onChange={(e) => setForm({ ...form, upiPayeeName: e.target.value })} />
            </div>
            <div className="form-field">
              <label className="form-label">Default Electricity Rate (₹/u)</label>
              <input type="number" step="0.5" min="0" className="input" value={form.defaultElectricityRate ?? 8} onChange={(e) => setForm({ ...form, defaultElectricityRate: e.target.value })} />
            </div>
            <div className="form-field">
              <label className="form-label">Default Water Rate (₹/u)</label>
              <input type="number" step="0.5" min="0" className="input" value={form.defaultWaterRate ?? 40} onChange={(e) => setForm({ ...form, defaultWaterRate: e.target.value })} />
            </div>
            <div className="form-field full">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={Boolean(form.lateFee?.enabled)}
                  onChange={(e) => setForm({ ...form, lateFee: { ...form.lateFee, enabled: e.target.checked } })}
                />
                Enable automatic late fees after grace period
              </label>
            </div>
            <div className="form-field">
              <label className="form-label">Late Fee Type</label>
              <select
                className="select"
                value={form.lateFee?.type || 'flat'}
                onChange={(e) => setForm({ ...form, lateFee: { ...form.lateFee, type: e.target.value } })}
              >
                <option value="flat">Flat Amount (₹)</option>
                <option value="per_day">Per Day (₹/day)</option>
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">Late Fee Amount (₹)</label>
              <input type="number" min="0" className="input" value={form.lateFee?.amount ?? 500} onChange={(e) => setForm({ ...form, lateFee: { ...form.lateFee, amount: e.target.value } })} />
            </div>
            <div className="form-field">
              <label className="form-label">Grace Days</label>
              <input type="number" min="0" className="input" value={form.lateFee?.graceDays ?? 3} onChange={(e) => setForm({ ...form, lateFee: { ...form.lateFee, graceDays: e.target.value } })} />
            </div>
            <div className="form-field">
              <label className="form-label">Default Monthly Due Day</label>
              <input type="number" min="1" max="28" className="input" value={form.defaultDueDay ?? 5} onChange={(e) => setForm({ ...form, defaultDueDay: e.target.value })} />
            </div>
            <div className="form-field full">
              <label className="form-label">PDF Receipt Footer Terms</label>
              <textarea className="textarea" value={form.receiptTerms || ''} onChange={(e) => setForm({ ...form, receiptTerms: e.target.value })} />
            </div>
            <div className="form-field full">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </form>

        <div className="flex-col gap-4">
          <div className="card">
            <div className="card-header">
              <div className="card-title">UPI QR Code</div>
            </div>
            <div className="card-body flex-col gap-3">
              {form.upiQrCode?.url ? (
                <img src={form.upiQrCode.url} alt="UPI QR code" className="upi-qr" style={{ width: 180, height: 180 }} />
              ) : (
                <p className="text-sm muted">No UPI QR image uploaded yet. Tenants will still see your UPI ID.</p>
              )}
              <label className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}>
                <IconUpload size={15} /> Upload QR Image
                <input type="file" accept="image/*" hidden onChange={(e) => uploadQr(e.target.files?.[0])} />
              </label>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Appearance</div>
            </div>
            <div className="card-body flex-col gap-2">
              <p className="text-sm muted">Choose how RentFlow renders on this browser.</p>
              <div className="tabs mt-2">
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
