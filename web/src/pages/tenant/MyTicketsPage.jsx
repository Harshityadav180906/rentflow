import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { TICKET_CATEGORIES, TICKET_PRIORITIES } from '../../lib/constants';
import { formatDateTime } from '../../lib/format';
import Modal from '../../components/Modal';
import Badge from '../../components/Badge';
import { EmptyState, LoadingState } from '../../components/EmptyState';
import { IconPlus, IconWrench } from '../../components/Icons';

export default function MyTicketsPage() {
  const toast = useToast();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [category, setCategory] = useState('Plumbing');
  const [priority, setPriority] = useState('Medium');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/tickets', { limit: 40 });
      setTickets(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('category', category);
      fd.append('priority', priority);
      fd.append('title', title.trim());
      fd.append('description', description.trim());
      Array.from(photos).slice(0, 5).forEach((file) => fd.append('photos', file));

      const res = await api.upload('/api/tickets', fd);
      toast.success(res.message);
      setTitle('');
      setDescription('');
      setPhotos([]);
      setModalOpen(false);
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
          <h1>Maintenance Requests</h1>
          <p className="page-subtitle">Report plumbing, electrical, Wi-Fi, or other issues with photos and track live status.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <IconPlus size={16} /> Raise Ticket
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading your tickets..." />
      ) : tickets.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconWrench size={24} />}
            title="No maintenance requests"
            description="Need a repair? Raise a ticket and attach photos so your landlord can resolve it quickly."
          />
        </div>
      ) : (
        <div className="notice-list">
          {tickets.map((t) => (
            <article key={t._id} className="notice-card">
              <div className="flex items-center justify-between gap-2 wrap">
                <div className="flex items-center gap-2 wrap">
                  <span className="mono text-xs muted">{t.ticketNumber}</span>
                  <Badge tone="neutral">{t.category}</Badge>
                  <Badge status={t.priority} />
                </div>
                <Badge status={t.status} />
              </div>
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>{t.title}</h3>
              <p className="text-sm muted">{t.description}</p>
              {t.photos?.length > 0 ? (
                <div className="photo-strip mt-2">
                  {t.photos.map((p, i) => (
                    <a key={i} href={p.url} target="_blank" rel="noreferrer">
                      <img src={p.url} alt={`Issue ${i + 1}`} className="photo-thumb" />
                    </a>
                  ))}
                </div>
              ) : null}
              {t.resolutionNote || t.adminNotes ? (
                <div className="alert alert-info mt-2">
                  <span><strong>Landlord update:</strong> {t.resolutionNote || t.adminNotes}</span>
                </div>
              ) : null}
              <div className="text-xs muted">Raised on {formatDateTime(t.createdAt)}</div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Raise Maintenance Ticket"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="raise-ticket-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </>
        }
      >
        <form id="raise-ticket-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field">
            <label className="form-label">Category</label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Priority</label>
            <select className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
              {TICKET_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div className="form-field full">
            <label className="form-label">Issue Title</label>
            <input className="input" required placeholder="e.g. Bathroom tap leaking" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="form-field full">
            <label className="form-label">Description</label>
            <textarea className="textarea" required placeholder="Describe the issue and best time to visit..." value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="form-field full">
            <label className="form-label">Photos (up to 5 images)</label>
            <input type="file" accept="image/*" multiple className="input" onChange={(e) => setPhotos(e.target.files || [])} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
