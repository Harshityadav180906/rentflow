import { useCallback, useEffect, useState } from 'react';
import { api, downloadAuthenticatedFile } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatINR } from '../../lib/format';
import Badge from '../../components/Badge';
import { EmptyState, LoadingState } from '../../components/EmptyState';
import { IconDownload, IconWallet } from '../../components/Icons';

export default function MyPaymentsPage() {
  const toast = useToast();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/payments', { limit: 50 });
      setPayments(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const downloadReceipt = async (p) => {
    try {
      await downloadAuthenticatedFile(
        `/api/payments/${p._id}/receipt`,
        `RentFlow-Receipt-${p.receiptNumber || p._id}.pdf`
      );
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Payment History &amp; Receipts</h1>
          <p className="page-subtitle">Check verification status and download PDF receipts for all approved rent payments.</p>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <LoadingState label="Loading payments..." />
        ) : payments.length === 0 ? (
          <EmptyState
            icon={<IconWallet size={24} />}
            title="No payment submissions yet"
            description="Your submitted UPI proofs and approved receipts will show up here."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bill</th>
                  <th>Method &amp; UTR</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th className="text-right">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div className="cell-title mono">{p.bill?.billNumber || '—'}</div>
                      <div className="cell-sub mono">{p.receiptNumber || '—'}</div>
                    </td>
                    <td>
                      <div>{p.method}</div>
                      <div className="cell-sub mono">{p.utrNumber || '—'}</div>
                    </td>
                    <td>{formatDate(p.paymentDate)}</td>
                    <td className="font-semibold">{formatINR(p.amount)}</td>
                    <td>
                      <Badge status={p.status} />
                      {p.rejectionReason ? (
                        <div className="cell-sub" style={{ color: 'var(--danger-text)' }}>{p.rejectionReason}</div>
                      ) : null}
                    </td>
                    <td className="text-right">
                      {p.status === 'Approved' ? (
                        <button type="button" className="btn btn-secondary btn-xs" onClick={() => downloadReceipt(p)}>
                          <IconDownload size={13} /> Download PDF
                        </button>
                      ) : (
                        <span className="text-xs muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
