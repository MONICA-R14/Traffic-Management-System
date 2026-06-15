import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { fmtMoney, fmtDate } from '../../utils/format';

export default function PaymentHistory() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [downloading, setDownloading] = useState(null);

  useEffect(() => {
    api.get('/api/user/payments')
      .then(r => setPayments(r.data?.data?.payments ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function downloadReceipt(payment_id, transaction_ref) {
    setDownloading(payment_id);
    try {
      const response = await api.get(`/api/user/payments/${payment_id}/receipt`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Receipt-${transaction_ref}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (ex) {
      alert('Receipt not available yet. Try again later.');
    } finally {
      setDownloading(null);
    }
  }

  function exportCsv() {
    const headers = ['Payment ID','Challan ID','Vehicle','Violation','Amount Paid','Mode','Transaction Ref','Date'];
    const rows = payments.map(p => [
      p.payment_id, p.challan_id, p.vehicle_number, p.violation_name,
      p.amount_paid, p.payment_mode, p.transaction_ref, fmtDate(p.payment_date),
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'payment_history.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  const totalPaid = payments.reduce((s, p) => s + Number(p.amount_paid ?? 0), 0);

  return (
    <div>
      <div className="ph">
        <h1>🧾 Payment History</h1>
        <p>All fine payments made through your account</p>
      </div>

      {!loading && payments.length > 0 && (
        <div style={{ display: 'flex', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
          <div className="card" style={{ flex: 1, minWidth: 160, textAlign: 'center', padding: '16px 20px' }}>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>Total Payments</div>
            <div style={{ fontSize: 24, fontWeight: 700 }}>{payments.length}</div>
          </div>
          <div className="card" style={{ flex: 1, minWidth: 160, textAlign: 'center', padding: '16px 20px' }}>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>Total Paid</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--tc)' }}>{fmtMoney(totalPaid)}</div>
          </div>
          <div className="card" style={{ flex: 1, minWidth: 160, textAlign: 'center', padding: '16px 20px' }}>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>Last Payment</div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{fmtDate(payments[0]?.payment_date)}</div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-hd">
          <span className="card-title">Payment Records</span>
          {payments.length > 0 && (
            <button className="btn btn-sec btn-sm" onClick={exportCsv}>⬇ CSV</button>
          )}
        </div>

        {loading ? (
          <div style={{ color: 'var(--text2)', fontSize: 13, padding: 16 }}>Loading…</div>
        ) : payments.length === 0 ? (
          <div className="empty">
            <div className="ei">🧾</div>
            <p>No payments made yet</p>
          </div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Transaction Ref</th>
                  <th>Challan #</th>
                  <th>Vehicle</th>
                  <th>Violation</th>
                  <th>Amount</th>
                  <th>Mode</th>
                  <th>Date</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {payments.map(p => (
                  <tr key={p.payment_id}>
                    <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--tc)', fontWeight: 600 }}>
                      {p.transaction_ref}
                    </td>
                    <td className="tb">#{p.challan_id}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700 }}>{p.vehicle_number}</td>
                    <td style={{ fontSize: 12, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.violation_name}
                    </td>
                    <td className="ty" style={{ fontWeight: 700 }}>{fmtMoney(p.amount_paid)}</td>
                    <td>
                      <span style={{
                        display: 'inline-block', padding: '2px 8px', borderRadius: 20,
                        fontSize: 11, fontWeight: 600, textTransform: 'uppercase',
                        background: 'rgba(16,185,129,0.12)', color: '#10b981',
                      }}>
                        {p.payment_mode}
                      </span>
                    </td>
                    <td className="tb">{fmtDate(p.payment_date)}</td>
                    <td>
                      {p.receipt_pdf_url ? (
                        <button
                          className="btn btn-sec btn-sm"
                          disabled={downloading === p.payment_id}
                          onClick={() => downloadReceipt(p.payment_id, p.transaction_ref)}
                        >
                          {downloading === p.payment_id ? '…' : '🧾'}
                        </button>
                      ) : (
                        <span style={{ fontSize: 11, color: 'var(--text3)' }}>—</span>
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
