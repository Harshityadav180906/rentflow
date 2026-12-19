import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatINR, formatMonthLabel } from '../../lib/format';
import { LoadingState } from '../../components/EmptyState';
import Badge from '../../components/Badge';
import RevenueChart from '../../components/RevenueChart';
import {
  IconBuilding,
  IconRefresh,
  IconRupee,
  IconWallet,
  IconWrench,
} from '../../components/Icons';

export default function AdminDashboard() {
  const { setUnreadCount } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/dashboard/admin');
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

  const handleGenerateMonthly = async () => {
    setGenerating(true);
    try {
      const res = await api.post('/api/bills/generate', {});
      toast.success(res.message);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  if (loading || !data) {
    return <LoadingState label="Loading landlord dashboard..." />;
  }

  const { summary, monthlyRevenue, recentPayments, recentTickets, currentMonth } = data;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Overview · {formatMonthLabel(currentMonth)}</h1>
          <p className="page-subtitle">
            Real-time snapshot of rent collections, occupancy, pending proofs, and maintenance.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={load}>
            <IconRefresh size={16} /> Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleGenerateMonthly}
            disabled={generating}
          >
            {generating ? 'Generating...' : 'Generate Monthly Bills'}
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Collected (This Month)</span>
            <span className="kpi-icon green"><IconRupee size={19} /></span>
          </div>
          <div className="kpi-value">{formatINR(summary.totalCollectedThisMonth)}</div>
          <div className="kpi-meta">All-time collected: {formatINR(summary.totalCollectedAllTime)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Pending Rent</span>
            <span className="kpi-icon amber"><IconWallet size={19} /></span>
          </div>
          <div className="kpi-value">{formatINR(summary.pendingRent)}</div>
          <div className="kpi-meta">
            {summary.pendingBillsCount} open bill(s) · Overdue: {formatINR(summary.overdueRent)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Occupancy Rate</span>
            <span className="kpi-icon blue"><IconBuilding size={19} /></span>
          </div>
          <div className="kpi-value">{summary.occupancyRate}%</div>
          <div className="kpi-meta">
            {summary.occupiedRooms} / {summary.totalRooms} occupied · {summary.vacantRooms} vacant
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Open Tickets</span>
            <span className="kpi-icon red"><IconWrench size={19} /></span>
          </div>
          <div className="kpi-value">{summary.totalUnresolvedTickets}</div>
          <div className="kpi-meta">
            {summary.openTickets} open · {summary.inProgressTickets} in progress · {summary.pendingPaymentApprovals} proofs waiting
          </div>
        </div>
      </div>

      {/* Chart + Action Queue */}
      <div className="dash-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Billed vs Collected Revenue</div>
              <div className="card-subtitle">Last 6 billing months (INR)</div>
            </div>
            <Link to="/admin/bills" className="btn btn-secondary btn-sm">View Bills</Link>
          </div>
          <div className="card-body">
            <RevenueChart data={monthlyRevenue} />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Open Maintenance Tickets</div>
              <div className="card-subtitle">Latest unresolved complaints</div>
            </div>
            <Link to="/admin/tickets" className="btn btn-secondary btn-sm">Manage</Link>
          </div>
          <div className="compact-list">
            {recentTickets.length === 0 ? (
              <div className="card-body muted text-sm">No open maintenance tickets.</div>
            ) : (
              recentTickets.map((t) => (
                <div key={t._id} className="compact-item">
                  <div style={{ minWidth: 0 }}>
                    <div className="cell-title truncate">{t.title}</div>
                    <div className="cell-sub">
                      {t.room?.roomNumber ? `Unit ${t.room.roomNumber}` : '—'} · {t.category} · {t.user?.name}
                    </div>
                  </div>
                  <Badge status={t.status} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Payments */}
      <div className="card mt-6">
        <div className="card-header">
          <div>
            <div className="card-title">Recent Payments</div>
            <div className="card-subtitle">
              {summary.pendingPaymentApprovals > 0
                ? `${summary.pendingPaymentApprovals} payment proof(s) awaiting approval`
                : 'All payment submissions reviewed'}
            </div>
          </div>
          <Link to="/admin/payments" className="btn btn-secondary btn-sm">Open Payments</Link>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tenant / Unit</th>
                <th>Bill</th>
                <th>Method / UTR</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentPayments.length === 0 ? (
                <tr>
                  <td colSpan="6" className="muted" style={{ textAlign: 'center', padding: 28 }}>
                    No payment records yet.
                  </td>
                </tr>
              ) : (
                recentPayments.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div className="cell-title">{p.user?.name || '—'}</div>
                      <div className="cell-sub">
                        {p.building?.code || ''} · Unit {p.room?.roomNumber || '—'}
                      </div>
                    </td>
                    <td className="mono text-sm">{p.bill?.billNumber || '—'}</td>
                    <td>
                      <div>{p.method}</div>
                      <div className="cell-sub mono">{p.utrNumber || '—'}</div>
                    </td>
                    <td>{formatDate(p.paymentDate)}</td>
                    <td className="font-semibold">{formatINR(p.amount)}</td>
                    <td><Badge status={p.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
