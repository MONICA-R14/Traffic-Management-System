import React, { useState, useEffect, useMemo } from 'react';
import api from '../../services/api';
import Badge from '../../components/ui/Badge';
import { fmtDate } from '../../utils/format';

const REASONS = [
  'Challan issued in error',
  'Wrong vehicle details',
  'Violation did not occur',
  'Paid but not updated',
  'Technical/system error',
  'Other',
];

function statusColor(status) {
  if (status === 'approved') return { bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.3)', dot: '#10b981' };
  if (status === 'rejected') return { bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.3)', dot: '#ef4444' };
  return { bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.3)', dot: '#f59e0b' };
}

export default function DisputeChallan() {
  const [challans, setChallans]   = useState([]);
  const [disputes, setDisputes]   = useState([]);
  const [loading, setLoading]     = useState(true);

  const [form, setForm]           = useState({ challan_id: '', category: REASONS[0], description: '' });
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr]             = useState('');
  const [success, setSuccess]     = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/api/user/challans').then(r => {
        const all = r.data?.data?.challans ?? [];
        setChallans(all.filter(c => c.status === 'unpaid' || c.status === 'overdue'));
      }).catch(() => {}),
      api.get('/api/user/disputes').then(r => setDisputes(r.data?.data?.disputes ?? [])).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  function setF(key, val) { setForm(p => ({ ...p, [key]: val })); setErr(''); }

  async function submit(e) {
    e.preventDefault();
    if (!form.challan_id) { setErr('Please select a challan.'); return; }
    if (!form.description.trim()) { setErr('Please provide a description.'); return; }
    setSubmitting(true); setErr('');
    try {
      const reason = `${form.category}: ${form.description.trim()}`;
      await api.post('/api/user/disputes', { challan_id: Number(form.challan_id), reason });
      setSuccess('Dispute submitted successfully. An admin will review it shortly.');
      setForm({ challan_id: '', category: REASONS[0], description: '' });
      // Refresh dispute list
      api.get('/api/user/disputes').then(r => setDisputes(r.data?.data?.disputes ?? [])).catch(() => {});
    } catch (ex) {
      setErr(ex.response?.data?.message ?? 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  const disputedChallanIds = useMemo(
    () => new Set(disputes.map(d => Number(d.challan_id))),
    [disputes],
  );

  const eligibleChallans = useMemo(
    () => challans.filter(c => !disputedChallanIds.has(Number(c.challan_id))),
    [challans, disputedChallanIds],
  );

  return (
    <div>
      <div className="ph">
        <h1>⚖️ Dispute a Challan</h1>
        <p>Challenge a challan you believe was issued incorrectly</p>
      </div>

      {loading ? (
        <div style={{ color: 'var(--text2)', fontSize: 13, padding: 16 }}>Loading…</div>
      ) : (
        <div className="grid2">
          {/* Left panel — form */}
          <div className="card">
            <div className="card-hd"><span className="card-title">📝 Raise a Dispute</span></div>

            {success && (
              <div className="alert-b" style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)', marginBottom: 12 }}>
                ✅ {success}
              </div>
            )}

            {eligibleChallans.length === 0 ? (
              <div className="empty">
                <div className="ei">📭</div>
                <p>No eligible unpaid challans to dispute</p>
                <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 4 }}>Only unpaid challans without an existing dispute can be disputed.</p>
              </div>
            ) : (
              <form onSubmit={submit}>
                <div className="form-g">
                  <label className="lbl">Select Challan *</label>
                  <select className="inp" value={form.challan_id} onChange={e => setF('challan_id', e.target.value)}>
                    <option value="">— Choose a challan —</option>
                    {eligibleChallans.map(c => (
                      <option key={c.challan_id} value={c.challan_id}>
                        #{c.challan_id} · {c.vehicle_number} · {c.violation_name} · {fmtDate(c.challan_date)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-g" style={{ marginTop: 10 }}>
                  <label className="lbl">Reason Category *</label>
                  <select className="inp" value={form.category} onChange={e => setF('category', e.target.value)}>
                    {REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div className="form-g" style={{ marginTop: 10 }}>
                  <label className="lbl">Description *</label>
                  <textarea
                    className="inp"
                    rows={4}
                    placeholder="Describe why this challan should be reviewed or cancelled…"
                    value={form.description}
                    onChange={e => setF('description', e.target.value)}
                    style={{ resize: 'vertical' }}
                  />
                </div>
                {err && <div className="alert-b alert-d" style={{ marginTop: 8 }}>{err}</div>}
                <button type="submit" className="btn btn-warn" style={{ marginTop: 12, width: '100%' }} disabled={submitting}>
                  {submitting ? 'Submitting…' : '⚖️ Submit Dispute'}
                </button>
              </form>
            )}
          </div>

          {/* Right panel — dispute history */}
          <div className="card">
            <div className="card-hd"><span className="card-title">📜 Dispute History</span></div>
            {disputes.length === 0 ? (
              <div className="empty"><div className="ei">📭</div><p>No disputes raised yet</p></div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {disputes.map(d => {
                  const col = statusColor(d.status);
                  return (
                    <div key={d.dispute_id} style={{
                      background: col.bg, border: `1px solid ${col.border}`,
                      borderRadius: 10, padding: '12px 14px',
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>Challan #{d.challan_id}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div style={{ width: 8, height: 8, borderRadius: '50%', background: col.dot }} />
                          <Badge status={d.status} label={d.status.toUpperCase()} />
                        </div>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 4, lineHeight: 1.4 }}>
                        <strong>Reason:</strong> {d.reason}
                      </div>
                      {d.admin_remark && (
                        <div style={{ fontSize: 12, color: 'var(--text2)', background: 'rgba(0,0,0,0.15)', borderRadius: 6, padding: '6px 10px', marginTop: 6 }}>
                          <strong>Admin remarks:</strong> {d.admin_remark}
                        </div>
                      )}
                      <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 6 }}>
                        Submitted: {fmtDate(d.created_at)}
                        {d.resolved_at && ` · Resolved: ${fmtDate(d.resolved_at)}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
