import { useCallback, useEffect, useState } from 'react';
import { api, downloadAuthenticatedFile } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatINR, formatMonthLabel } from '../../lib/format';
import Modal from '../../components/Modal';
import Badge from '../../components/Badge';
import { EmptyState, LoadingState } from '../../components/EmptyState';
import { IconDownload, IconReceipt, IconUpload } from '../../components/Icons';

export default function MyBillsPage() {
  const toast = useToast();
  const [bills, setBills] = useState([]);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  const [payBill, setPayBill] = useState(null);
  const [amount, setAmount] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [screenshot, setScreenshot] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, infoRes] = await Promise.all([
        api.get('/api/bills', { limit: 40 }),
        api.get('/api/settings/payment-info'),
      ]);
      setBills(bRes.data || []);
      setPaymentInfo(infoRes.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openPay = (bill) => {
    setPayBill(bill);
    setAmount(bill.balanceDue);
    setUtrNumber('');
    setNotes('');
    setScreenshot(null);
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    if (!payBill) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('billId', payBill._id);
      fd.append('amount', String(amount));
      fd.append('method', 'UPI');
      fd.append('utrNumber', utrNumber.trim());
      fd.append('notes', notes.trim());
      if (screenshot) fd.append('screenshot', screenshot);

      const res = await api.upload('/api/payments/submit', fd);
      toast.success(res.message);
      setPayBill(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const copyUpi = () => {
    if (!paymentInfo?.upiId) return;
    navigator.clipboard?.writeText(paymentInfo.upiId);
    toast.success('UPI ID copied to clipboard!');
  };

  const downloadReceipt = async (bill) => {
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
          <h1>My Bills &amp; UPI Payment</h1>
          <p className="page-subtitle">Scan the landlord&apos;s UPI QR code, submit your UTR proof, and download PDF receipts once approved.</p>
        </div>
      </div>

      {paymentInfo ? (
        <div className="card mb-4">
          <div className="card-body">
            <div className="upi-box">
              {paymentInfo.upiQrCodeUrl ? (
                <img src={paymentInfo.upiQrCodeUrl} alt="Landlord UPI QR Code" className="upi-qr" />
              ) : null}
              <div className="flex-col gap-2">
                <div className="text-xs muted font-semibold" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Official UPI Payment Details
                </div>
                <div className="flex items-center gap-2 wrap">
                  <span className="mono font-bold" style={{ fontSize: 18 }}>{paymentInfo.upiId}</span>
                  <button type="button" className="btn btn-secondary btn-xs" onClick={copyUpi}>
                    Copy UPI ID
                  </button>
                </div>
                <div className="text-sm muted">
                  Payee: <strong>{paymentInfo.upiPayeeName}</strong>
                  {paymentInfo.landlordPhone ? ` · Contact: ${paymentInfo.landlordPhone}` : ''}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div className="card">
        {loading ? (
          <LoadingState label="Loading your bills..." />
        ) : bills.length === 0 ? (
          <EmptyState
            icon={<IconReceipt size={24} />}
            title="No bills generated yet"
            description="Your monthly rent and utility invoices will appear here."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bill / Month</th>
                  <th>Base Rent</th>
                  <th>Electricity</th>
                  <th>Water</th>
                  <th>Late Fee</th>
                  <th>Total / Balance</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {bills.map((b) => (
                  <tr key={b._id}>
                    <td>
                      <div className="cell-title mono">{b.billNumber}</div>
                      <div className="cell-sub">{formatMonthLabel(b.billingMonth)}</div>
                    </td>
                    <td>{formatINR(b.baseRent)}</td>
                    <td>
                      <div>{formatINR(b.electricity?.amount || 0)}</div>
                      <div className="cell-sub">{b.electricity?.units || 0} units</div>
                    </td>
                    <td>
                      <div>{formatINR(b.water?.amount || 0)}</div>
                      <div className="cell-sub">{b.water?.units || 0} units</div>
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
                        {b.balanceDue > 0 && b.status !== 'Paid' && b.status !== 'Waived' ? (
                          <button type="button" className="btn btn-primary btn-xs" onClick={() => openPay(b)}>
                            <IconUpload size={13} /> Pay Proof
                          </button>
                        ) : null}
                        {b.paidAmount > 0 ? (
                          <button type="button" className="btn btn-secondary btn-xs" onClick={() => downloadReceipt(b)}>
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

      <Modal
        open={Boolean(payBill)}
        onClose={() => setPayBill(null)}
        title={payBill ? `Submit Payment Proof · ${payBill.billNumber}` : 'Submit Payment Proof'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setPayBill(null)}>Cancel</button>
            <button type="submit" form="submit-proof-form" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit for Verification'}
            </button>
          </>
        }
      >
        <form id="submit-proof-form" onSubmit={handleSubmitProof} className="flex-col gap-3">
          {paymentInfo?.upiId ? (
            <div className="alert alert-info">
              <span>Pay <strong>{formatINR(payBill?.balanceDue || 0)}</strong> to UPI ID <code className="mono">{paymentInfo.upiId}</code> and submit the UTR below.</span>
            </div>
          ) : null}
          <div className="form-field">
            <label className="form-label">Amount Paid (₹)</label>
            <input type="number" min="1" step="0.01" className="input" required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">UTR / UPI Transaction ID</label>
            <input className="input mono" required placeholder="e.g. 435219876543" value={utrNumber} onChange={(e) => setUtrNumber(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">Payment Screenshot (JPEG/PNG/WEBP)</label>
            <input type="file" accept="image/*" className="input" onChange={(e) => setScreenshot(e.target.files?.[0] || null)} />
          </div>
          <div className="form-field">
            <label className="form-label">Notes (optional)</label>
            <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
