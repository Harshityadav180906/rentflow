import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { TICKET_CATEGORIES, TICKET_STATUSES } from '../../lib/constants';
import { formatDateTime } from '../../lib/format';
import Modal from '../../components/Modal';
import Badge from '../../components/Badge';
import { EmptyState, LoadingState } from '../../components/EmptyState';
import { IconWrench } from '../../components/Icons';

export default function TicketsPage() {
  const toast = useToast();
  const [tickets, setTickets] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState(null);
  const [nextStatus, setNextStatus] = useState('Open');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/tickets', {
        status: statusFilter,
        category: catFilter,
        limit: 60,
      });
      setTickets(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, catFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openManage = (ticket) => {
    setSelected(ticket);
    setNextStatus(ticket.status);
    setNote(ticket.resolutionNote || ticket.adminNotes || '');
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await api.patch(`/api/tickets/${selected._id}/status`, {
        status: nextStatus,
        resolutionNote: nextStatus === 'Resolved' ? note : undefined,
        adminNotes: nextStatus !== 'Resolved' ? note : undefined,
      });
      toast.success(res.message);
      setSelected(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Maintenance Tickets</h1>
          <p className="page-subtitle">Track plumbing, electrical, Wi-Fi, and general repair requests from Open to Resolved.</p>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="toolbar">
            <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              {TICKET_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className="select" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
              <option value="">All Categories</option>
              {TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <span className="text-xs muted">{tickets.length} ticket(s)</span>
        </div>

        {loading ? (
          <LoadingState label="Loading maintenance tickets..." />
        ) : tickets.length === 0 ? (
          <EmptyState
            icon={<IconWrench size={24} />}
            title="No maintenance tickets"
            description="All resident units are running smoothly."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Tenant / Unit</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Raised</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t._id}>
                    <td>
                      <div className="cell-title">{t.title}</div>
                      <div className="cell-sub mono">{t.ticketNumber}</div>
                    </td>
                    <td>
                      <div className="cell-title">{t.user?.name}</div>
                      <div className="cell-sub">{t.building?.code} · Unit {t.room?.roomNumber}</div>
                    </td>
                    <td><Badge tone="neutral">{t.category}</Badge></td>
                    <td><Badge status={t.priority} /></td>
                    <td>{formatDateTime(t.createdAt)}</td>
                    <td><Badge status={t.status} /></td>
                    <td className="text-right">
                      <button type="button" className="btn btn-secondary btn-xs" onClick={() => openManage(t)}>
                        Update
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.ticketNumber} · ${selected.title}` : 'Update Ticket'}
        wide
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>Close</button>
            <button type="submit" form="ticket-update-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Updating...' : 'Save & Notify Tenant'}
            </button>
          </>
        }
      >
        {selected ? (
          <div className="flex-col gap-4">
            <div>
              <div className="flex gap-2 wrap mb-2">
                <Badge tone="neutral">{selected.category}</Badge>
                <Badge status={selected.priority} />
                <Badge status={selected.status} />
                <span className="text-xs muted">
                  Unit {selected.room?.roomNumber} · {selected.user?.name} ({selected.user?.phone || 'No phone'})
                </span>
              </div>
              <p className="text-sm">{selected.description}</p>
            </div>

            {selected.photos?.length > 0 ? (
              <div>
                <div className="form-label mb-2">Attached Photos</div>
                <div className="photo-strip">
                  {selected.photos.map((p, idx) => (
                    <a key={idx} href={p.url} target="_blank" rel="noreferrer">
                      <img src={p.url} alt={`Ticket attachment ${idx + 1}`} className="photo-thumb" />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}

            <form id="ticket-update-form" onSubmit={handleUpdate} className="form-grid">
              <div className="form-field">
                <label className="form-label">Update Status</label>
                <select className="select" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                  {TICKET_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="form-field full">
                <label className="form-label">Admin / Resolution Note</label>
                <textarea
                  className="textarea"
                  placeholder="e.g. Plumber scheduled for tomorrow 11 AM."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </form>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
