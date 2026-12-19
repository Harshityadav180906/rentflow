import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../lib/format';
import { EmptyState, LoadingState } from '../components/EmptyState';
import Badge from '../components/Badge';
import { IconBell, IconCheck, IconTrash } from '../components/Icons';

const TYPE_LABEL = {
  bill_generated: 'New Bill',
  rent_due_3d: 'Due Reminder',
  rent_due_today: 'Due Today',
  rent_overdue_1d: 'Overdue Alert',
  rent_overdue_5d: 'Urgent Overdue',
  payment_submitted: 'Payment Proof',
  payment_approved: 'Payment Approved',
  payment_rejected: 'Payment Rejected',
  ticket_created: 'New Ticket',
  ticket_updated: 'Ticket Update',
  notice_broadcast: 'Notice',
  system: 'System',
};

export default function NotificationsPage() {
  const { setUnreadCount, isAdmin } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/notifications', {
        unreadOnly: unreadOnly ? 'true' : undefined,
        limit: 50,
      });
      setItems(res.data || []);
      setUnreadCount(res.unreadCount || 0);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, setUnreadCount, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    try {
      await api.patch(`/api/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/api/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const removeItem = async (id, wasUnread) => {
    try {
      await api.delete(`/api/notifications/${id}`);
      setItems((prev) => prev.filter((n) => n._id !== id));
      if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const sendTest = async () => {
    try {
      const res = await api.post('/api/notifications/test', {});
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
          <h1>Notification Center</h1>
          <p className="page-subtitle">Read &amp; unread history of smart billing reminders, payments, tickets, and notices.</p>
        </div>
        <div className="page-actions">
          <div className="tabs">
            <button type="button" className={`tab-btn${!unreadOnly ? ' active' : ''}`} onClick={() => setUnreadOnly(false)}>
              All
            </button>
            <button type="button" className={`tab-btn${unreadOnly ? ' active' : ''}`} onClick={() => setUnreadOnly(true)}>
              Unread Only
            </button>
          </div>
          {isAdmin ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={sendTest}>
              Send Test Alert
            </button>
          ) : null}
          <button type="button" className="btn btn-primary btn-sm" onClick={markAllRead}>
            <IconCheck size={15} /> Mark All Read
          </button>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <LoadingState label="Loading notifications..." />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<IconBell size={24} />}
            title={unreadOnly ? 'You are all caught up!' : 'No notifications yet'}
            description="Rent due alerts, payment confirmations, ticket updates, and building notices will appear here."
          />
        ) : (
          <div>
            {items.map((n) => (
              <div key={n._id} className={`notif-row${n.isRead ? '' : ' unread'}`}>
                <div className="flex gap-3" style={{ minWidth: 0 }}>
                  {!n.isRead ? <span className="notif-dot" /> : <span style={{ width: 9 }} />}
                  <div style={{ minWidth: 0 }}>
                    <div className="flex items-center gap-2 wrap">
                      <span className="font-semibold">{n.title}</span>
                      <Badge tone={n.type?.includes('overdue') || n.type === 'payment_rejected' ? 'danger' : n.type?.includes('approved') ? 'success' : 'accent'}>
                        {TYPE_LABEL[n.type] || n.type}
                      </Badge>
                    </div>
                    <p className="text-sm muted mt-2">{n.body}</p>
                    <div className="text-xs muted mt-2">
                      {formatDateTime(n.createdAt)} · Push: {n.pushStatus}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1" style={{ flexShrink: 0 }}>
                  {!n.isRead ? (
                    <button type="button" className="btn btn-secondary btn-xs" onClick={() => markRead(n._id)}>
                      Mark read
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={() => removeItem(n._id, !n.isRead)}
                    aria-label="Delete notification"
                  >
                    <IconTrash size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
