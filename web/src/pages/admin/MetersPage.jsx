import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatINR, formatMonthLabel, getCurrentMonthKey } from '../../lib/format';
import Modal from '../../components/Modal';
import Badge from '../../components/Badge';
import { EmptyState, LoadingState } from '../../components/EmptyState';
import { IconBolt, IconPlus, IconTrash } from '../../components/Icons';

export default function MetersPage() {
  const toast = useToast();
  const [readings, setReadings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [utilityFilter, setUtilityFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    roomId: '',
    utilityType: 'electricity',
    previousReading: 0,
    currentReading: '',
    ratePerUnit: 8,
    billingMonth: getCurrentMonthKey(),
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, rRes] = await Promise.all([
        api.get('/api/meters', { utilityType: utilityFilter, billingMonth: monthFilter, limit: 60 }),
        api.get('/api/rooms'),
      ]);
      setReadings(mRes.data || []);
      setRooms(rRes.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [utilityFilter, monthFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const fetchRoomLatest = async (roomId, utilityType) => {
    if (!roomId) return;
    try {
      const res = await api.get(`/api/meters/latest/${roomId}`);
      const info = res.data?.[utilityType];
      if (info) {
        setForm((prev) => ({
          ...prev,
          roomId,
          utilityType,
          previousReading: info.previousReading,
          ratePerUnit: info.ratePerUnit,
          currentReading: info.previousReading,
        }));
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  const unitsPreview = Math.max(0, Number(form.currentReading || 0) - Number(form.previousReading || 0));
  const amountPreview = unitsPreview * Number(form.ratePerUnit || 0);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/api/meters', {
        ...form,
        previousReading: Number(form.previousReading),
        currentReading: Number(form.currentReading),
        ratePerUnit: Number(form.ratePerUnit),
      });
      toast.success(res.message);
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this unbilled meter reading?')) return;
    try {
      await api.delete(`/api/meters/${id}`);
      toast.success('Reading removed.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Electricity &amp; Water Sub-Meters</h1>
          <p className="page-subtitle">Record monthly readings manually or receive automated smart meter pushes via API.</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              const firstRoomId = rooms[0]?._id || '';
              setModalOpen(true);
              if (firstRoomId) fetchRoomLatest(firstRoomId, 'electricity');
            }}
          >
            <IconPlus size={16} /> Record Reading
          </button>
        </div>
      </div>

      <div className="alert alert-info mb-4">
        <IconBolt size={18} />
        <div>
          <strong>IoT Smart Meter Webhook Ready:</strong> Push automated readings to{' '}
          <code className="mono">POST /api/meters/auto-reading</code> with header{' '}
          <code className="mono">x-iot-api-key</code> and JSON body{' '}
          <code className="mono">{'{"meterId":"ELEC-SRH-101","readingValue":1450}'}</code>.
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="toolbar">
            <select className="select" value={utilityFilter} onChange={(e) => setUtilityFilter(e.target.value)}>
              <option value="">All Utilities</option>
              <option value="electricity">Electricity</option>
              <option value="water">Water</option>
            </select>
            <input
              type="month"
              className="input"
              style={{ width: 'auto' }}
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            />
          </div>
          <span className="text-xs muted">{readings.length} reading(s)</span>
        </div>

        {loading ? (
          <LoadingState label="Loading meter readings..." />
        ) : readings.length === 0 ? (
          <EmptyState
            icon={<IconBolt size={24} />}
            title="No meter readings yet"
            description="Record electricity or water readings to auto-attach them during monthly bill generation."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Unit / Meter</th>
                  <th>Utility</th>
                  <th>Billing Month</th>
                  <th>Prev → Curr</th>
                  <th>Units × Rate</th>
                  <th>Total (₹)</th>
                  <th>Source</th>
                  <th>Bill</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {readings.map((m) => (
                  <tr key={m._id}>
                    <td>
                      <div className="cell-title">Unit {m.room?.roomNumber || '—'}</div>
                      <div className="cell-sub mono">{m.meterId || m.building?.name}</div>
                    </td>
                    <td><Badge tone={m.utilityType === 'electricity' ? 'warning' : 'info'}>{m.utilityType}</Badge></td>
                    <td>
                      <div>{formatMonthLabel(m.billingMonth)}</div>
                      <div className="cell-sub">{formatDate(m.readingDate)}</div>
                    </td>
                    <td className="mono">{m.previousReading} → {m.currentReading}</td>
                    <td>{m.unitsConsumed} u × ₹{m.ratePerUnit}</td>
                    <td className="font-semibold">{formatINR(m.amount, { decimals: true })}</td>
                    <td><Badge tone={m.source === 'iot' ? 'accent' : 'neutral'}>{m.source.toUpperCase()}</Badge></td>
                    <td>{m.bill ? <Badge tone="success">{m.bill.billNumber}</Badge> : <span className="text-xs muted">Unbilled</span>}</td>
                    <td className="text-right">
                      {!m.bill ? (
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => handleDelete(m._id)}>
                          <IconTrash size={14} />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Utility Meter Reading"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="meter-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Reading'}
            </button>
          </>
        }
      >
        <form id="meter-form" onSubmit={handleCreate} className="form-grid">
          <div className="form-field">
            <label className="form-label">Room / Unit</label>
            <select
              className="select"
              required
              value={form.roomId}
              onChange={(e) => fetchRoomLatest(e.target.value, form.utilityType)}
            >
              <option value="">Select unit...</option>
              {rooms.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.building?.code} · Unit {r.roomNumber}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Utility Type</label>
            <select
              className="select"
              value={form.utilityType}
              onChange={(e) => fetchRoomLatest(form.roomId, e.target.value)}
            >
              <option value="electricity">Electricity</option>
              <option value="water">Water</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Previous Reading</label>
            <input type="number" step="0.1" min="0" className="input" required value={form.previousReading} onChange={(e) => setForm({ ...form, previousReading: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Current Reading</label>
            <input type="number" step="0.1" min="0" className="input" required value={form.currentReading} onChange={(e) => setForm({ ...form, currentReading: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Rate per Unit (₹)</label>
            <input type="number" step="0.5" min="0" className="input" required value={form.ratePerUnit} onChange={(e) => setForm({ ...form, ratePerUnit: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Billing Month</label>
            <input type="month" className="input" required value={form.billingMonth} onChange={(e) => setForm({ ...form, billingMonth: e.target.value })} />
          </div>
          <div className="form-field full">
            <div className="calc-preview">
              <div>
                <div className="text-xs muted font-semibold">Auto-Calculated Consumption</div>
                <div className="font-bold">{unitsPreview.toFixed(2)} units × ₹{form.ratePerUnit || 0}</div>
              </div>
              <div className="font-bold" style={{ fontSize: 20, color: 'var(--accent-text)' }}>
                {formatINR(amountPreview, { decimals: true })}
              </div>
            </div>
          </div>
          <div className="form-field full">
            <label className="form-label">Notes (optional)</label>
            <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
