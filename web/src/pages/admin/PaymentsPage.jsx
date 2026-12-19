import { useCallback, useEffect, useState } from 'react';
import { api, downloadAuthenticatedFile } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatINR } from '../../lib/format';
import Modal from '../../components/Modal';
import Badge from '../../components/Badge';
import { EmptyState, LoadingState } from '../../components/EmptyState';
import { IconCheck, IconDownload, IconWallet } from '../../components/Icons';

export default function PaymentsPage() {
  const toast = useToast();
  const [payments, setPayments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [previewUrl, setPreviewUrl] = useState('');
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/payments', { status: statusFilter, limit: 60 });
      setPayments(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleApprove = async (payment) => {
    try {
      const res = await api.patch(`/api/payments/${payment._id}/verify`, {});
      toast.success(res.message);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      const res = await api.patch(`/api/payments/${rejectTarget._id}/reject`, {
        reason: rejectReason || 'Transaction proof could not be verified.',
      });
      toast.success(res.message);
      setRejectTarget(null);
      setRejectReason('');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleReceipt = async (p) => {
    try {
      await downloadAuthenticatedFile(
        `/api/payments/${p._id}/receipt`,
        `RentFlow-Receipt-${p.receiptNumber || p._id}.pdf`
      );
    } catch (err) {
      toast.error(err.message);
    }
  };

  const pendingCount = payments.filter((p) => p.status === 'Pending').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Payments &amp; Approvals</h1>
          <p className="page-subtitle">Verify tenant UPI proofs, inspect screenshots, reject invalid entries, and download PDF receipts.</p>
        </div>
        <div className="page-actions">
          <div className="tabs">
            {['', 'Pending', 'Approved', 'Rejected'].map((st) => (
              <button
                key={st || 'all'}
                type="button"
                className={`tab-btn${statusFilter === st ? ' active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {st || 'All'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {pendingCount > 0 && statusFilter !== 'Approved' && statusFilter !== 'Rejected' ? (
        <div className="alert alert-warning mb-4">
          <span>
            <strong>{pendingCount}</strong> payment proof(s) waiting for your verification.
          </span>
        </div>
      ) : null}

      <div className="card">
        {loading ? (
          <LoadingState label="Loading payment ledger..." />
        ) : payments.length === 0 ? (
          <EmptyState
            icon={<IconWallet size={24} />}
            title="No payments found"
            description="Tenant UPI submissions and manually recorded cash payments appear here."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tenant / Unit</th>
                  <th>Bill / Receipt</th>
                  <th>Method &amp; UTR</th>
                  <th>Proof</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div className="cell-title">{p.user?.name}</div>
                      <div className="cell-sub">{p.building?.code} · Unit {p.room?.roomNumber}</div>
                    </td>
                    <td>
                      <div className="mono text-sm">{p.bill?.billNumber || '—'}</div>
                      <div className="cell-sub mono">{p.receiptNumber || 'No receipt yet'}</div>
                    </td>
                    <td>
                      <div>{p.method}</div>
                      <div className="cell-sub mono">{p.utrNumber || '—'}</div>
                    </td>
                    <td>
                      {p.screenshot?.url ? (
                        <button type="button" className="btn btn-secondary btn-xs" onClick={() => setPreviewUrl(p.screenshot.url)}>
                          View Shot
                        </button>
                      ) : (
                        <span className="text-xs muted">—</span>
                      )}
                    </td>
                    <td>{formatDate(p.paymentDate)}</td>
                    <td className="font-semibold">{formatINR(p.amount)}</td>
                    <td>
                      <Badge status={p.status} />
                      {p.rejectionReason ? (
                        <div className="cell-sub" style={{ maxWidth: 160 }}>{p.rejectionReason}</div>
                      ) : null}
                    </td>
                    <td className="text-right">
                      <div className="flex gap-1" style={{ justifyContent: 'flex-end' }}>
                        {p.status === 'Pending' ? (
                          <>
                            <button type="button" className="btn btn-success btn-xs" onClick={() => handleApprove(p)}>
                              <IconCheck size={13} /> Approve
                            </button>
                            <button type="button" className="btn btn-danger btn-xs" onClick={() => setRejectTarget(p)}>
                              Reject
                            </button>
                          </>
                        ) : null}
                        {p.status === 'Approved' ? (
                          <button type="button" className="btn btn-secondary btn-xs" onClick={() => handleReceipt(p)}>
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

      {/* Screenshot Preview Modal */}
      <Modal open={Boolean(previewUrl)} onClose={() => setPreviewUrl('')} title="Payment Screenshot Proof" wide>
        {previewUrl ? (
          <img src={previewUrl} alt="Tenant payment proof screenshot" className="screenshot-preview" />
        ) : null}
      </Modal>

      {/* Reject Reason Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Payment Proof"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setRejectTarget(null)}>Cancel</button>
            <button type="submit" form="reject-form" className="btn btn-danger">Confirm Reject</button>
          </>
        }
      >
        <form id="reject-form" onSubmit={handleReject} className="flex-col gap-3">
          <p className="text-sm muted">
            The tenant will receive an instant push alert explaining why the proof was rejected.
          </p>
          <div className="form-field">
            <label className="form-label">Rejection Reason</label>
            <textarea
              className="textarea"
              required
              placeholder="e.g. UTR not found in bank statement or amount mismatch."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
