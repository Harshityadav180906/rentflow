import { useCallback, useEffect, useState } from 'react';
import { api, downloadAuthenticatedFile } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatINR, formatMonthLabel, getCurrentMonthKey } from '../../lib/format';
import Modal from '../../components/Modal';
import Badge from '../../components/Badge';
import { EmptyState, LoadingState } from '../../components/EmptyState';
import { IconBell, IconDownload, IconPlus, IconReceipt } from '../../components/Icons';

export default function BillsPage() {
  const toast = useToast();
  const [bills, setBills] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [genOpen, setGenOpen] = useState(false);
  const [genMonth, setGenMonth] = useState(getCurrentMonthKey());
  const [generating, setGenerating] = useState(false);

  const [manualPayBill, setManualPayBill] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', method: 'Cash', utrNumber: '', notes: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/bills', {
        status: statusFilter,
        billingMonth: monthFilter,
        limit: 60,
      });
      setBills(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, monthFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleBatchGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await api.post('/api/bills/generate', {
        billingMonth: genMonth,
        sendNotification: true,
      });
      toast.success(res.message);
      setGenOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleRunReminders = async () => {
    try {
      const res = await api.post('/api/bills/run-reminders', {});
      const s = res.data || {};
      toast.success(`Checked ${s.checked || 0} bill(s). Sent ${((s.dueIn3Days || 0) + (s.dueToday || 0) + (s.overdue1Day || 0) + (s.overdue5Days || 0))} reminder(s).`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openManualPay = (bill) => {
    setManualPayBill(bill);
    setPayForm({ amount: bill.balanceDue, method: 'Cash', utrNumber: '', notes: 'Recorded by landlord' });
  };

  const submitManualPay = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/api/payments/manual', {
        billId: manualPayBill._id,
        amount: Number(payForm.amount),
        method: payForm.method,
        utrNumber: payForm.utrNumber,
        notes: payForm.notes,
      });
      toast.success(res.message);
      setManualPayBill(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDownload = async (bill) => {
    try {
      await downloadAuthenticatedFile(
        `/api/bills/${bill._id}/receipt`,
        `RentFlow-Receipt-${bill.receiptNumber || bill.billNumber}.pdf`
      );
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Monthly Bills</h1>
          <p className="page-subtitle">Auto-generated on the 1st of every month with linked electricity &amp; water sub-meters.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={handleRunReminders}>
            <IconBell size={16} /> Run Smart Reminders
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setGenOpen(true)}>
            <IconPlus size={16} /> Generate Bills
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="toolbar">
            <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="Unpaid">Unpaid</option>
              <option value="PendingVerification">Pending Verification</option>
              <option value="PartiallyPaid">Partially Paid</option>
              <option value="Overdue">Overdue</option>
              <option value="Paid">Paid</option>
            </select>
            <input
              type="month"
              className="input"
              style={{ width: 'auto' }}
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            />
          </div>
          <span className="text-xs muted">{bills.length} bill(s)</span>
        </div>

        {loading ? (
          <LoadingState label="Loading bills..." />
        ) : bills.length === 0 ? (
          <EmptyState
            icon={<IconReceipt size={24} />}
            title="No bills found"
            description="Generate monthly bills to invoice all active tenants."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bill No. / Month</th>
                  <th>Tenant / Unit</th>
                  <th>Rent + Utilities</th>
                  <th>Late Fee</th>
                  <th>Total / Balance</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bills.map((b) => (
                  <tr key={b._id}>
                    <td>
                      <div className="cell-title mono">{b.billNumber}</div>
                      <div className="cell-sub">{formatMonthLabel(b.billingMonth)}</div>
                    </td>
                    <td>
                      <div className="cell-title">{b.user?.name}</div>
                      <div className="cell-sub">{b.building?.code} · Unit {b.room?.roomNumber}</div>
                    </td>
                    <td>
                      <div>Rent: {formatINR(b.baseRent)}</div>
                      <div className="cell-sub">
                        Util: {formatINR(b.utilityTotal)} (E:{b.electricity?.units || 0}u / W:{b.water?.units || 0}u)
                      </div>
                    </td>
                    <td>{b.lateFee > 0 ? formatINR(b.lateFee) : '—'}</td>
                    <td>
                      <div className="font-semibold">{formatINR(b.totalAmount)}</div>
                      <div className="cell-sub">Due: {formatINR(b.balanceDue)}</div>
                    </td>
                    <td>{formatDate(b.dueDate)}</td>
                    <td><Badge status={b.status} /></td>
                    <td className="text-right">
                      <div className="flex gap-1" style={{ justifyContent: 'flex-end' }}>
                        {b.balanceDue > 0 && b.status !== 'Waived' ? (
                          <button type="button" className="btn btn-success btn-xs" onClick={() => openManualPay(b)}>
                            Record Pay
                          </button>
                        ) : null}
                        {b.paidAmount > 0 ? (
                          <button type="button" className="btn btn-secondary btn-xs" onClick={() => handleDownload(b)}>
                            <IconDownload size={13} /> PDF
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

      {/* Batch Generate Modal */}
      <Modal
        open={genOpen}
        onClose={() => setGenOpen(false)}
        title="Generate Monthly Bills"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setGenOpen(false)}>Cancel</button>
            <button type="submit" form="gen-form" className="btn btn-primary" disabled={generating}>
              {generating ? 'Generating...' : 'Generate Now'}
            </button>
          </>
        }
      >
        <form id="gen-form" onSubmit={handleBatchGenerate} className="flex-col gap-3">
          <p className="text-sm muted">
            Creates itemized bills for all active tenants who do not already have a bill for this month.
            Unbilled electricity &amp; water readings are attached automatically.
          </p>
          <div className="form-field">
            <label className="form-label">Billing Month</label>
            <input type="month" className="input" required value={genMonth} onChange={(e) => setGenMonth(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* Manual Payment Modal */}
      <Modal
        open={Boolean(manualPayBill)}
        onClose={() => setManualPayBill(null)}
        title={manualPayBill ? `Record Payment · ${manualPayBill.billNumber}` : 'Record Payment'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setManualPayBill(null)}>Cancel</button>
            <button type="submit" form="manual-pay-form" className="btn btn-success">Save &amp; Generate Receipt</button>
          </>
        }
      >
        <form id="manual-pay-form" onSubmit={submitManualPay} className="form-grid">
          <div className="form-field">
            <label className="form-label">Amount (₹)</label>
            <input type="number" min="1" step="0.01" className="input" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Method</label>
            <select className="select" value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BankTransfer">Bank Transfer</option>
              <option value="Cheque">Cheque</option>
            </select>
          </div>
          <div className="form-field full">
            <label className="form-label">UTR / Reference ID (optional)</label>
            <input className="input mono" value={payForm.utrNumber} onChange={(e) => setPayForm({ ...payForm, utrNumber: e.target.value })} />
          </div>
          <div className="form-field full">
            <label className="form-label">Notes</label>
            <input className="input" value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
