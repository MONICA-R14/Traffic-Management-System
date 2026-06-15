import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../../services/api';
import Badge from '../../components/ui/Badge';
import EvidenceGallery from '../../components/ui/EvidenceGallery';
import { useModal } from '../../components/ui/Modal';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import { fmtMoney, fmtDate, fmtDateTime } from '../../utils/format';

const FILTERS = ['all', 'unpaid', 'paid', 'disputed', 'cancelled'];

function exportCsv(challans) {
  const headers = ['ID', 'Vehicle', 'Type', 'Violation', 'Date', 'Due Date', 'Base Fine', 'Fine Amount', 'Late Fee', 'Total', 'Status'];
  const rows = challans.map(c => [
    c.challan_id,
    c.vehicle_number,
    c.vehicle_type ?? '',
    c.violation_name,
    fmtDate(c.challan_date),
    fmtDate(c.due_date),
    Number(c.base_violation_fine ?? c.base_fine ?? 0),
    Number(c.fine_amount ?? 0),
    Number(c.late_fee ?? 0),
    Number(c.total_fine ?? 0),
    c.status,
  ]);
  const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `my_challans_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function MyChallans() {
  const showToast = useToast();
  const { openModal, closeModal } = useModal();
  const confirm = useConfirm();

  const [challans, setChallans]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch]         = useState('');
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api.get('/api/officer/challans')
      .then(r => setChallans(r.data?.data?.challans ?? []))
      .catch(() => showToast('Failed to load challans', 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    let list = challans;
    if (statusFilter !== 'all') list = list.filter(c => c.status === statusFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(c =>
        String(c.challan_id).includes(q) ||
        (c.vehicle_number ?? '').toLowerCase().includes(q) ||
        (c.violation_name ?? '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [challans, statusFilter, search]);

  async function handleCancel(challan) {
    closeModal();
    const ok = await confirm({
      title: 'Cancel Challan',
      message: `Cancel challan #${challan.challan_id} for ${challan.vehicle_number}? This action cannot be undone.`,
      okLabel: 'Cancel Challan',
      okClass: 'btn btn-dan btn-sm',
    });
    if (!ok) return;

    const reason = window.prompt('Enter cancellation reason:');
    if (!reason?.trim()) { showToast('Reason is required', 'error'); return; }

    setCancelling(true);
    try {
      await api.put(`/api/officer/challans/${challan.challan_id}/cancel`, { reason: reason.trim() });
      showToast(`Challan #${challan.challan_id} cancelled`, 'success');
      load();
    } catch (e) {
      showToast(e.response?.data?.message ?? 'Failed to cancel challan', 'error');
    }
    setCancelling(false);
  }

  function openDetail(challan) {
    openModal({
      title: `Challan #${challan.challan_id}`,
      size: 'large',
      body: (
        <div>
          {/* Status row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <Badge status={challan.status} />
            {challan.can_cancel && (
              <button
                className="btn btn-dan btn-sm"
                onClick={() => handleCancel(challan)}
                disabled={cancelling}
              >
                🗑️ Cancel Challan
              </button>
            )}
          </div>

          {/* Fields grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 20px', fontSize: 13, marginBottom: 16 }}>
            <div><span style={{ color: 'var(--text3)', fontSize: 11 }}>VEHICLE</span><br /><strong>{challan.vehicle_number}</strong> <span style={{ color: 'var(--text2)', fontSize: 11 }}>{challan.vehicle_type}</span></div>
            <div><span style={{ color: 'var(--text3)', fontSize: 11 }}>VIOLATION</span><br /><strong>{challan.violation_name}</strong> <span style={{ color: 'var(--text2)', fontSize: 11 }}>[{challan.violation_code}]</span></div>
            <div><span style={{ color: 'var(--text3)', fontSize: 11 }}>DATE ISSUED</span><br /><strong>{fmtDate(challan.challan_date)}</strong></div>
            <div><span style={{ color: 'var(--text3)', fontSize: 11 }}>DUE DATE</span><br /><strong>{fmtDate(challan.due_date)}</strong></div>
            <div><span style={{ color: 'var(--text3)', fontSize: 11 }}>LOCATION</span><br /><strong>{challan.location ?? '—'}</strong></div>
            <div><span style={{ color: 'var(--text3)', fontSize: 11 }}>REPEAT OFFENSES</span><br /><strong>{challan.repeat_offense_count ?? 0}</strong> × {challan.fine_multiplier ?? 1}</div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '12px 0' }} />

          {/* Fine breakdown */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 8 }}>FINE BREAKDOWN</div>
            <div style={{ display: 'flex', gap: 20, fontSize: 13 }}>
              <div><span style={{ color: 'var(--text2)' }}>Base</span><br /><strong>{fmtMoney(challan.base_violation_fine ?? challan.base_fine)}</strong></div>
              <div><span style={{ color: 'var(--text2)' }}>Fine Amount</span><br /><strong className="ty">{fmtMoney(challan.fine_amount)}</strong></div>
              <div><span style={{ color: 'var(--text2)' }}>Late Fee</span><br /><strong className={challan.late_fee > 0 ? 'trd' : ''}>{fmtMoney(challan.late_fee ?? 0)}</strong></div>
              <div><span style={{ color: 'var(--text2)' }}>Total</span><br /><strong style={{ fontSize: 16 }} className="ty">{fmtMoney(challan.total_fine)}</strong></div>
            </div>
          </div>

          {challan.notes && (
            <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 12 }}>
              <span style={{ color: 'var(--text3)' }}>Notes: </span>{challan.notes}
            </div>
          )}

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '12px 0' }} />

          <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 8 }}>EVIDENCE</div>
          <EvidenceGallery evidence={challan.evidence ?? []} />
        </div>
      ),
      footer: (
        <button className="btn btn-sec btn-sm" onClick={closeModal}>Close</button>
      ),
    });
  }

  return (
    <div>
      <div className="ph">
        <h1>📋 My Challans</h1>
        <p>All challans issued by you</p>
      </div>

      <div className="card">
        {/* Toolbar */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {FILTERS.map(f => (
              <button
                key={f}
                className={`btn btn-sm ${statusFilter === f ? 'btn-primary' : 'btn-sec'}`}
                onClick={() => setStatusFilter(f)}
              >
                {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="si"
              placeholder="Search ID, vehicle, violation…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ width: 220 }}
            />
            <button className="btn btn-sec btn-sm" onClick={() => exportCsv(filtered)} disabled={!filtered.length}>
              ⬇ CSV
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ color: 'var(--text3)', fontSize: 13, padding: '20px 0' }}>Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <div className="ei">📭</div>
            <p>No challans found{statusFilter !== 'all' ? ` with status "${statusFilter}"` : ''}</p>
          </div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>#ID</th>
                  <th>Vehicle</th>
                  <th>Violation</th>
                  <th>Date</th>
                  <th>Fine</th>
                  <th>Late Fee</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => (
                  <tr
                    key={c.challan_id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => openDetail(c)}
                  >
                    <td className="tb">#{c.challan_id}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.vehicle_number}</div>
                      <div style={{ fontSize: 10, color: 'var(--text3)' }}>{c.vehicle_type}</div>
                    </td>
                    <td style={{ fontSize: 12 }}>{c.violation_name}</td>
                    <td style={{ fontSize: 12, color: 'var(--text2)' }}>{fmtDate(c.challan_date)}</td>
                    <td className="ty" style={{ fontWeight: 600 }}>{fmtMoney(c.fine_amount)}</td>
                    <td className={c.late_fee > 0 ? 'trd' : ''} style={{ fontSize: 12 }}>
                      {c.late_fee > 0 ? fmtMoney(c.late_fee) : '—'}
                    </td>
                    <td className="ty" style={{ fontWeight: 700 }}>{fmtMoney(c.total_fine)}</td>
                    <td><Badge status={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text3)' }}>
          Showing {filtered.length} of {challans.length} challans · Click a row to view details
        </div>
      </div>
    </div>
  );
}
