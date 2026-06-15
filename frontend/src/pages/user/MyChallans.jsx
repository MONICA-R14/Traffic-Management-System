import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Badge from '../../components/ui/Badge';
import { fmtMoney, fmtDate } from '../../utils/format';

const today = new Date();
today.setHours(0, 0, 0, 0);

function isOverdue(c) {
  return c.status === 'unpaid' && new Date(c.due_date) < today;
}

function DetailModal({ challan, onClose, onPayNow }) {
  if (!challan) return null;
  const overdue = isOverdue(challan);
  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <span className="modal-title">📋 Challan #{challan.challan_id}</span>
          <button className="modal-cls" onClick={onClose}>✕</button>
        </div>
        <div className="modal-bd">
          {overdue && (
            <div className="alert-b alert-d" style={{ marginBottom: 12 }}>
              ⏰ This challan is overdue. A late fee of ₹{fmtMoney(challan.late_fee)} has been applied.
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {[
              ['Vehicle',      challan.vehicle_number],
              ['Violation',    challan.violation_name],
              ['Severity',     challan.severity],
              ['Location',     challan.location],
              ['Issued On',    fmtDate(challan.challan_date)],
              ['Due Date',     fmtDate(challan.due_date)],
              ['Officer',      `${challan.officer_name} (${challan.officer_badge ?? 'N/A'})`],
              ['Base Fine',    fmtMoney(challan.fine_amount)],
              ['Late Fee',     fmtMoney(challan.late_fee)],
              ['Total',        fmtMoney(challan.total_fine)],
              ['Status',       null],
              ['Notes',        challan.notes ?? '—'],
            ].map(([label, val]) => (
              <div key={label}>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>{label}</div>
                {label === 'Status' ? (
                  <Badge status={overdue ? 'unpaid' : challan.status} label={overdue ? 'OVERDUE' : undefined} />
                ) : (
                  <div style={{ fontSize: 13, color: 'var(--text1)', fontWeight: label === 'Total' ? 700 : 400 }}>
                    {val}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec" onClick={onClose}>Close</button>
          {challan.status === 'unpaid' && (
            <button className="btn btn-suc" onClick={() => onPayNow(challan)}>💳 Pay Now</button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MyChallans() {
  const navigate = useNavigate();
  const [challans, setChallans] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [filter, setFilter]     = useState('all');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    api.get('/api/user/challans')
      .then(r => setChallans(r.data?.data?.challans ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (filter === 'all')     return challans;
    if (filter === 'overdue') return challans.filter(isOverdue);
    return challans.filter(c => c.status === filter);
  }, [challans, filter]);

  function exportCsv() {
    const headers = ['ID','Vehicle','Violation','Location','Date','Due','Base Fine','Late Fee','Total','Status','Officer'];
    const rows = filtered.map(c => [
      c.challan_id, c.vehicle_number, c.violation_name, c.location,
      fmtDate(c.challan_date), fmtDate(c.due_date),
      c.fine_amount, c.late_fee, c.total_fine,
      isOverdue(c) ? 'OVERDUE' : c.status,
      `${c.officer_name} (${c.officer_badge ?? ''})`,
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'my_challans.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  function handlePayNow(challan) {
    setSelected(null);
    navigate('/user/pay', { state: { preselect: [challan.challan_id] } });
  }

  const counts = useMemo(() => ({
    all: challans.length,
    unpaid: challans.filter(c => c.status === 'unpaid').length,
    paid: challans.filter(c => c.status === 'paid').length,
    overdue: challans.filter(isOverdue).length,
    disputed: challans.filter(c => c.status === 'disputed').length,
  }), [challans]);

  return (
    <div>
      <div className="ph">
        <h1>📋 My Challans</h1>
        <p>All challans issued against your registered vehicles</p>
      </div>

      {/* Filter tabs */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {[
            { key: 'all',      label: `All (${counts.all})` },
            { key: 'unpaid',   label: `Unpaid (${counts.unpaid})` },
            { key: 'overdue',  label: `Overdue (${counts.overdue})` },
            { key: 'paid',     label: `Paid (${counts.paid})` },
            { key: 'disputed', label: `Disputed (${counts.disputed})` },
          ].map(({ key, label }) => (
            <button
              key={key}
              className={`btn btn-sm ${filter === key ? 'btn-primary' : 'btn-sec'}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
          <button className="btn btn-sec btn-sm" style={{ marginLeft: 'auto' }} onClick={exportCsv}>
            ⬇ CSV
          </button>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ color: 'var(--text2)', fontSize: 13, padding: 16 }}>Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="empty"><div className="ei">📭</div><p>No challans found</p></div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>#ID</th>
                  <th>Vehicle</th>
                  <th>Violation</th>
                  <th>Date</th>
                  <th>Due</th>
                  <th>Total Fine</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => {
                  const overdue = isOverdue(c);
                  return (
                    <tr
                      key={c.challan_id}
                      style={{ cursor: 'pointer', background: overdue ? 'rgba(239,68,68,0.05)' : undefined }}
                      onClick={() => setSelected(c)}
                    >
                      <td className="tb">#{c.challan_id}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700 }}>{c.vehicle_number}</td>
                      <td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.violation_name}
                      </td>
                      <td className="tb">{fmtDate(c.challan_date)}</td>
                      <td className="tb" style={{ color: overdue ? '#f87171' : 'var(--text2)' }}>
                        {fmtDate(c.due_date)}
                      </td>
                      <td className="ty" style={{ fontWeight: 700 }}>{fmtMoney(c.total_fine)}</td>
                      <td>
                        <Badge status={overdue ? 'unpaid' : c.status} label={overdue ? 'OVERDUE' : undefined} />
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        {c.status === 'unpaid' && (
                          <button
                            className="btn btn-suc btn-sm"
                            onClick={() => handlePayNow(c)}
                          >
                            Pay
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <DetailModal challan={selected} onClose={() => setSelected(null)} onPayNow={handlePayNow} />
      )}
    </div>
  );
}
