import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import Badge from '../../components/ui/Badge';
import { fmtMoney, fmtDate } from '../../utils/format';
import { useToast } from '../../components/ui/Toast';

function ResolveModal({ dispute, onClose, onResolved }) {
  const showToast = useToast();
  const [remark,    setRemark]    = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function resolve(decision) {
    if (!remark.trim()) { showToast('Admin remark is required', 'error'); return; }
    setSubmitting(true);
    try {
      await api.put(`/api/admin/disputes/${dispute.dispute_id}`, { decision, admin_remark: remark.trim() });
      showToast(decision === 'accepted' ? 'Dispute accepted — challan cancelled' : 'Dispute rejected — challan restored to unpaid', 'success');
      onResolved();
      onClose();
    } catch (ex) {
      showToast(ex.response?.data?.message ?? 'Failed', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const fine = Number(dispute.fine_amount ?? dispute.base_fine ?? 0);

  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 540 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <span className="modal-title">⚖️ Resolve Dispute #{dispute.dispute_id}</span>
          <button className="modal-cls" onClick={onClose}>✕</button>
        </div>
        <div className="modal-bd">
          {/* Challan details */}
          <div style={{ background: 'var(--bg3)', borderRadius: 10, padding: '12px 14px', marginBottom: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {[
                ['Vehicle',      dispute.vehicle_number],
                ['Violation',    dispute.violation_name],
                ['Location',     dispute.location],
                ['Fine',         fmtMoney(fine)],
                ['Challan Date', fmtDate(dispute.challan_date)],
                ['Due Date',     fmtDate(dispute.due_date)],
                ['Officer',      dispute.officer_name ?? '—'],
                ['Status',       null],
              ].map(([label, val]) => (
                <div key={label}>
                  <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>{label}</div>
                  {label === 'Status'
                    ? <Badge status={dispute.challan_status} />
                    : <div style={{ fontSize: 13, color: 'var(--text1)' }}>{val}</div>}
                </div>
              ))}
            </div>
            {dispute.notes && (
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 3 }}>Officer Notes</div>
                <div style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.5 }}>{dispute.notes}</div>
              </div>
            )}
          </div>

          {/* Dispute reason */}
          <div style={{ background: 'rgba(99,102,241,0.08)', borderRadius: 8, padding: '10px 12px', marginBottom: 14, border: '1px solid rgba(99,102,241,0.2)' }}>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>Dispute reason (by {dispute.user_name})</div>
            <div style={{ fontSize: 13, color: 'var(--text1)', lineHeight: 1.5 }}>{dispute.reason}</div>
          </div>

          <div className="form-g">
            <label className="lbl">Admin Remark <span style={{ color: '#f87171' }}>*</span></label>
            <textarea
              className="inp"
              rows={3}
              placeholder="Explain your decision…"
              value={remark}
              onChange={e => setRemark(e.target.value)}
              style={{ resize: 'vertical' }}
            />
          </div>
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec"  onClick={onClose} disabled={submitting}>Cancel</button>
          <button className="btn btn-dan"  onClick={() => resolve('rejected')} disabled={submitting}>
            {submitting ? '…' : '✕ Reject'}
          </button>
          <button className="btn btn-suc"  onClick={() => resolve('accepted')} disabled={submitting}>
            {submitting ? '…' : '✓ Approve'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminDisputes() {
  const [tab,       setTab]       = useState('pending');
  const [pending,   setPending]   = useState([]);
  const [resolved,  setResolved]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [selected,  setSelected]  = useState(null);

  const loadPending = useCallback(() => {
    setLoading(true);
    api.get('/api/admin/disputes')
      .then(r => setPending(r.data?.data?.disputes ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const loadResolved = useCallback(() => {
    setLoading(true);
    api.get('/api/admin/disputes/resolved')
      .then(r => setResolved(r.data?.data?.disputes ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (tab === 'pending') loadPending();
    else loadResolved();
  }, [tab, loadPending, loadResolved]);

  const rows = tab === 'pending' ? pending : resolved;

  return (
    <div>
      <div className="ph">
        <h1>⚖️ Disputes</h1>
        <p>Review and resolve challan disputes raised by citizens</p>
      </div>

      {/* Tabs */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className={`btn btn-sm ${tab === 'pending' ? 'btn-primary' : 'btn-sec'}`} onClick={() => setTab('pending')}>
            Pending ({pending.length || '…'})
          </button>
          <button className={`btn btn-sm ${tab === 'resolved' ? 'btn-primary' : 'btn-sec'}`} onClick={() => setTab('resolved')}>
            Resolved
          </button>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ color: 'var(--text2)', fontSize: 13, padding: 16 }}>Loading…</div>
        ) : rows.length === 0 ? (
          <div className="empty">
            <div className="ei">{tab === 'pending' ? '✅' : '📭'}</div>
            <p>{tab === 'pending' ? 'No pending disputes — all clear!' : 'No resolved disputes yet'}</p>
          </div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>#ID</th><th>Challan</th><th>Vehicle</th><th>Owner</th>
                  <th>Reason (excerpt)</th><th>Submitted</th><th>Status</th>
                  {tab === 'resolved' && <th>Resolved</th>}
                  {tab === 'pending' && <th></th>}
                </tr>
              </thead>
              <tbody>
                {rows.map(d => (
                  <tr key={d.dispute_id} style={{ cursor: tab === 'pending' ? 'pointer' : 'default' }}
                    onClick={() => tab === 'pending' && setSelected(d)}>
                    <td className="tb">#{d.dispute_id}</td>
                    <td className="tb">#{d.challan_id}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700 }}>{d.vehicle_number}</td>
                    <td style={{ fontSize: 12 }}>{d.user_name}</td>
                    <td style={{ fontSize: 12, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {d.reason}
                    </td>
                    <td className="tb">{fmtDate(d.created_at)}</td>
                    <td>
                      <Badge
                        status={d.status === 'accepted' ? 'paid' : d.status === 'rejected' ? 'cancelled' : 'pending'}
                        label={d.status}
                      />
                    </td>
                    {tab === 'resolved' && <td className="tb">{fmtDate(d.resolved_at)}</td>}
                    {tab === 'pending' && (
                      <td onClick={e => e.stopPropagation()}>
                        <button className="btn btn-warn btn-sm" onClick={() => setSelected(d)}>
                          Review
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Resolved remarks expansion for resolved tab */}
      {tab === 'resolved' && resolved.length > 0 && (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {resolved.slice(0, 5).map(d => d.admin_remark ? (
            <div key={d.dispute_id} style={{
              background: 'var(--bg2)', borderRadius: 8, padding: '10px 14px',
              border: '1px solid var(--border)', fontSize: 12,
            }}>
              <strong>Dispute #{d.dispute_id}</strong> —{' '}
              <Badge
                status={d.status === 'accepted' ? 'paid' : 'cancelled'}
                label={d.status}
              />{' '}
              <span style={{ color: 'var(--text2)', marginLeft: 6 }}>Admin remark: {d.admin_remark}</span>
            </div>
          ) : null)}
        </div>
      )}

      {selected && (
        <ResolveModal
          dispute={selected}
          onClose={() => setSelected(null)}
          onResolved={loadPending}
        />
      )}
    </div>
  );
}
