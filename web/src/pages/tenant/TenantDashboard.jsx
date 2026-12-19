import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatINR, formatMonthLabel } from '../../lib/format';
import { LoadingState } from '../../components/EmptyState';
import Badge from '../../components/Badge';
import { IconMegaphone, IconReceipt, IconWallet, IconWrench } from '../../components/Icons';

export default function TenantDashboard() {
  const { user, setUnreadCount } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/dashboard/tenant');
      setData(res.data);
      setUnreadCount(res.data?.summary?.unreadNotifications || 0);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount, toast]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !data) return <LoadingState label="Loading your resident dashboard..." />;

  const { profile, summary, currentBill, recentNotices, paymentInfo } = data;

  return (
    <div>
      <div className="hero-banner">
        <div>
          <h2>Welcome home, {user?.name?.split(' ')[0]}!</h2>
          <p>
            {profile?.building?.name
              ? `${profile.building.name} · Unit ${profile.room?.roomNumber} (${profile.floor?.label})`
              : 'Your unit assignment details appear here.'}
          </p>
        </div>
        <div className="flex gap-2 wrap">
          <Link to="/tenant/bills" className="btn btn-primary" style={{ background: '#ffffff', color: '#0f172a' }}>
            <IconReceipt size={16} /> Pay Rent
          </Link>
          <Link to="/tenant/tickets" className="btn btn-secondary" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.25)' }}>
            <IconWrench size={16} /> Raise Ticket
          </Link>
        </div>
      </div>

      <div className="kpi-grid mt-6">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Pending Balance</span>
            <span className="kpi-icon amber"><IconWallet size={19} /></span>
          </div>
          <div className="kpi-value">{formatINR(summary.totalPending)}</div>
          <div className="kpi-meta">
            {summary.nextDueDate ? `Next due: ${formatDate(summary.nextDueDate)}` : 'No pending dues'}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Monthly Base Rent</span>
            <span className="kpi-icon blue"><IconReceipt size={19} /></span>
          </div>
          <div className="kpi-value">{formatINR(summary.monthlyRent || 0)}</div>
          <div className="kpi-meta">Due day: {profile?.dueDay || 5}th of every month</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Open Maintenance Tickets</span>
            <span className="kpi-icon red"><IconWrench size={19} /></span>
          </div>
          <div className="kpi-value">{summary.openTickets}</div>
          <div className="kpi-meta">Track live status updates</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Unread Alerts</span>
            <span className="kpi-icon sky"><IconMegaphone size={19} /></span>
          </div>
          <div className="kpi-value">{summary.unreadNotifications}</div>
          <div className="kpi-meta">Bills, receipts &amp; building notices</div>
        </div>
      </div>

      <div className="dash-grid equal">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Current Bill Summary</div>
              <div className="card-subtitle">
                {currentBill ? formatMonthLabel(currentBill.billingMonth) : 'No bills generated yet'}
              </div>
            </div>
            {currentBill ? <Badge status={currentBill.status} /> : null}
          </div>
          <div className="card-body">
            {currentBill ? (
              <div className="flex-col gap-3">
                <div className="flex justify-between">
                  <span className="muted">Bill Number</span>
                  <span className="mono font-semibold">{currentBill.billNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="muted">Base Rent</span>
                  <span>{formatINR(currentBill.baseRent)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="muted">Electricity ({currentBill.electricity?.units || 0} u)</span>
                  <span>{formatINR(currentBill.electricity?.amount || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="muted">Water ({currentBill.water?.units || 0} u)</span>
                  <span>{formatINR(currentBill.water?.amount || 0)}</span>
                </div>
                {currentBill.lateFee > 0 ? (
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--danger-text)' }}>Late Fee</span>
                    <span style={{ color: 'var(--danger-text)' }}>{formatINR(currentBill.lateFee)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between" style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                  <span className="font-bold">Balance Due</span>
                  <span className="font-bold" style={{ fontSize: 18 }}>{formatINR(currentBill.balanceDue)}</span>
                </div>
                {paymentInfo?.upiId ? (
                  <div className="upi-box mt-2">
                    {paymentInfo.upiQrCodeUrl ? (
                      <img src={paymentInfo.upiQrCodeUrl} alt="Landlord UPI QR" className="upi-qr" style={{ width: 92, height: 92 }} />
                    ) : null}
                    <div>
                      <div className="text-xs muted font-semibold">Pay via UPI</div>
                      <div className="mono font-bold">{paymentInfo.upiId}</div>
                      <div className="text-xs muted">{paymentInfo.upiPayeeName}</div>
                    </div>
                  </div>
                ) : null}
                <Link to="/tenant/bills" className="btn btn-primary btn-block mt-2">
                  View Bills &amp; Submit Payment Proof
                </Link>
              </div>
            ) : (
              <p className="muted text-sm">No active bills right now. Check back on the 1st of next month.</p>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Recent Building Notices</div>
              <div className="card-subtitle">Announcements from landlord</div>
            </div>
            <Link to="/notices" className="btn btn-secondary btn-sm">View All</Link>
          </div>
          <div className="compact-list">
            {!recentNotices?.length ? (
              <div className="card-body muted text-sm">No notices at the moment.</div>
            ) : (
              recentNotices.map((n) => (
                <div key={n._id} className="compact-item">
                  <div style={{ minWidth: 0 }}>
                    <div className="cell-title truncate">{n.title}</div>
                    <div className="cell-sub truncate">{n.body}</div>
                  </div>
                  <Badge status={n.priority} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
