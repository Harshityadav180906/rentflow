import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { NOTICE_CATEGORIES, NOTICE_PRIORITIES } from '../lib/constants';
import { formatDateTime } from '../lib/format';
import Modal from '../components/Modal';
import Badge from '../components/Badge';
import { EmptyState, LoadingState } from '../components/EmptyState';
import { IconMegaphone, IconPlus, IconTrash } from '../components/Icons';

const INITIAL_FORM = {
  title: '',
  body: '',
  category: 'General',
  priority: 'Normal',
  building: '',
  isPinned: false,
  sendPush: true,
};

export default function NoticesPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [notices, setNotices] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const reqs = [api.get('/api/notices')];
      if (isAdmin) reqs.push(api.get('/api/buildings'));
      const [noticeRes, bldgRes] = await Promise.all(reqs);
      setNotices(noticeRes.data || []);
      if (bldgRes) setBuildings(bldgRes.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/api/notices', form);
      toast.success(res.message);
      setForm(INITIAL_FORM);
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this building notice?')) return;
    try {
      await api.delete(`/api/notices/${id}`);
      toast.success('Notice deleted.');
      setNotices((prev) => prev.filter((n) => n._id !== id));
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Building Notice Board</h1>
          <p className="page-subtitle">
            {isAdmin
              ? 'Post announcements and broadcast instant push alerts to residents.'
              : 'Important updates and announcements from your landlord.'}
          </p>
        </div>
        {isAdmin ? (
          <div className="page-actions">
            <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
              <IconPlus size={16} /> Post Notice
            </button>
          </div>
        ) : null}
      </div>

      {loading ? (
        <LoadingState label="Loading notices..." />
      ) : notices.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconMegaphone size={24} />}
            title="No announcements yet"
            description="Building-wide maintenance schedules, billing reminders, and community updates appear here."
          />
        </div>
      ) : (
        <div className="notice-list">
          {notices.map((notice) => (
            <article
              key={notice._id}
              className={`notice-card${notice.isPinned ? ' pinned' : ''}${notice.priority === 'Urgent' ? ' urgent' : ''}`}
            >
              <div className="flex items-center justify-between gap-2 wrap">
                <div className="flex items-center gap-2 wrap">
                  {notice.isPinned ? <Badge tone="accent">Pinned</Badge> : null}
                  <Badge status={notice.priority} />
                  <Badge tone="neutral">{notice.category}</Badge>
                  <span className="text-xs muted">
                    {notice.building ? notice.building.name : 'All Buildings'}
                  </span>
                </div>
                {isAdmin ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={() => handleDelete(notice._id)}
                    aria-label="Delete notice"
                  >
                    <IconTrash size={14} />
                  </button>
                ) : null}
              </div>
              <h3 style={{ fontSize: 16.5, fontWeight: 700 }}>{notice.title}</h3>
              <p className="muted" style={{ whiteSpace: 'pre-wrap' }}>{notice.body}</p>
              <div className="text-xs muted">
                Posted by {notice.createdBy?.name || 'Admin'} · {formatDateTime(notice.createdAt)}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Post Building Notice"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="notice-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Publishing...' : 'Publish & Broadcast'}
            </button>
          </>
        }
      >
        <form id="notice-form" onSubmit={handleCreate} className="form-grid">
          <div className="form-field full">
            <label className="form-label">Title</label>
            <input
              className="input"
              required
              placeholder="e.g. Water Tank Cleaning This Sunday"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label">Category</label>
            <select
              className="select"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {NOTICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Priority</label>
            <select
              className="select"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
            >
              {NOTICE_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div className="form-field full">
            <label className="form-label">Target Audience</label>
            <select
              className="select"
              value={form.building}
              onChange={(e) => setForm({ ...form, building: e.target.value })}
            >
              <option value="">All Buildings (Broadcast to all tenants)</option>
              {buildings.map((b) => <option key={b._id} value={b._id}>{b.name} ({b.code})</option>)}
            </select>
          </div>
          <div className="form-field full">
            <label className="form-label">Message</label>
            <textarea
              className="textarea"
              required
              placeholder="Write clear instructions, timings, or details..."
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.isPinned}
                onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
              />
              Pin to top of notice board
            </label>
          </div>
          <div className="form-field">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.sendPush}
                onChange={(e) => setForm({ ...form, sendPush: e.target.checked })}
              />
              Send push notification
            </label>
          </div>
        </form>
      </Modal>
    </div>
  );
}
