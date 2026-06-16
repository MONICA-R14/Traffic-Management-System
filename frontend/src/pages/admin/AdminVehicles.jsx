import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import Badge from '../../components/ui/Badge';
import { fmtDate } from '../../utils/format';
import { useToast } from '../../components/ui/Toast';

function VehicleDetailModal({ vehicle, onClose }) {
  const [challans, setChallans] = useState([]);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    if (!vehicle) return;
    // Use admin challans endpoint filtered by searching, or use search API
    api.get(`/api/search?q=${encodeURIComponent(vehicle.vehicle_number)}`)
      .then(r => setChallans(r.data?.data?.challans ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [vehicle]);

  if (!vehicle) return null;
  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 600 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <span className="modal-title">🚗 {vehicle.vehicle_number}</span>
          <button className="modal-cls" onClick={onClose}>✕</button>
        </div>
        <div className="modal-bd">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
            {[
              ['Type',        vehicle.vehicle_type],
              ['Status',      null],
              ['Owner',       vehicle.owner_name ?? 'Unclaimed'],
              ['Jurisdiction',vehicle.jurisdiction_name ?? '—'],
              ['Chassis',     vehicle.chassis_number ?? '—'],
              ['Pending',     `${vehicle.pending_challans} unpaid`],
              ['Total Challans', vehicle.total_challans],
            ].map(([label, val]) => (
              <div key={label}>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>{label}</div>
                {label === 'Status' ? <Badge status={vehicle.status} label={vehicle.status} /> : <div style={{ fontSize: 13 }}>{val}</div>}
              </div>
            ))}
          </div>

          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Challan History</div>
          {loading ? (
            <div style={{ fontSize: 12, color: 'var(--text2)' }}>Loading…</div>
          ) : challans.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--text3)' }}>No challan history</div>
          ) : (
            <div className="tbl-wrap" style={{ maxHeight: 220, overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr><th>Date</th><th>Violation</th><th>Officer</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {challans.map(c => (
                    <tr key={c.challan_id}>
                      <td className="tb">{fmtDate(c.challan_date)}</td>
                      <td style={{ fontSize: 12 }}>{c.violation_name}</td>
                      <td style={{ fontSize: 12 }}>{c.officer_name}</td>
                      <td><Badge status={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

function OcrAnalysisBox({ claim }) {
  if (claim.ocr_status === 'failed') {
    return (
      <div style={{ background: 'rgba(100,116,139,.12)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 12px', marginBottom: 12 }}>
        <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 6 }}>🔍 OCR Analysis</div>
        <div style={{ fontSize: 12, color: 'var(--text2)' }}>❌ Could not extract chassis number</div>
        {claim.ocr_raw_text && (
          <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 6, fontStyle: 'italic' }}>
            Raw text preview: "{claim.ocr_raw_text}"
          </div>
        )}
        <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 6 }}>Manual review required</div>
      </div>
    );
  }

  if (claim.chassis_match === true) {
    return (
      <div style={{ background: 'rgba(16,185,129,.12)', border: '1px solid rgba(16,185,129,.3)', borderRadius: 8, padding: '10px 12px', marginBottom: 12 }}>
        <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 4 }}>🔍 OCR Analysis</div>
        <div style={{ fontSize: 12, color: '#6ee7b7' }}>✅ OCR verified — chassis matched automatically</div>
      </div>
    );
  }

  // success/partial OCR but mismatch
  return (
    <div style={{ background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.3)', borderRadius: 8, padding: '10px 12px', marginBottom: 12 }}>
      <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 6 }}>🔍 OCR Analysis</div>
      <div style={{ fontSize: 12, fontFamily: 'monospace', marginBottom: 3 }}>
        Extracted: {claim.ocr_extracted_chassis || '—'} ❌
      </div>
      <div style={{ fontSize: 12, fontFamily: 'monospace', marginBottom: 6 }}>
        DB Chassis: {claim.db_chassis || '— (none on file)'}
      </div>
      <div style={{ fontSize: 12, color: '#fca5a5', marginBottom: 4 }}>⚠️ Mismatch — manual review required</div>
      <div style={{ fontSize: 11, color: 'var(--text3)' }}>Confidence: {Number(claim.ocr_confidence ?? 0).toFixed(1)}%</div>
    </div>
  );
}

function ClaimReviewModal({ claim, onClose, onResolved }) {
  const showToast = useToast();
  const [remark,    setRemark]    = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function resolve(decision) {
    if (!remark.trim()) { showToast('Admin remark is required', 'error'); return; }
    setSubmitting(true);
    try {
      await api.put(`/api/admin/vehicle-claims/${claim.id}`, { decision, admin_remark: remark.trim() });
      showToast(`Claim ${decision === 'approve' ? 'approved' : 'rejected'}`, 'success');
      onResolved();
      onClose();
    } catch (ex) {
      showToast(ex.response?.data?.message ?? 'Failed', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 460 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <span className="modal-title">📄 Review Claim — {claim.vehicle_number}</span>
          <button className="modal-cls" onClick={onClose}>✕</button>
        </div>
        <div className="modal-bd">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
            {[
              ['Claim Type',   claim.claim_type],
              ['Vehicle',      claim.vehicle_number],
              ['Vehicle Type', claim.vehicle_type],
              ['Submitted By', claim.user_name],
              ['Email',        claim.user_email],
              ['Submitted',    fmtDate(claim.created_at)],
            ].map(([label, val]) => (
              <div key={label}>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>{label}</div>
                <div style={{ fontSize: 13 }}>{val}</div>
              </div>
            ))}
          </div>
          {claim.chassis_last4 && (
            <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 10 }}>
              Chassis last 4: <code style={{ background: 'var(--bg3)', padding: '2px 6px', borderRadius: 4 }}>{claim.chassis_last4}</code>
            </div>
          )}
          {claim.rc_document_path && (
            <div style={{ marginBottom: 12 }}>
              <a href={`${api.defaults.baseURL}/${claim.rc_document_path}`} target="_blank" rel="noreferrer" className="btn btn-sec btn-sm">
                📄 Download RC Document
              </a>
            </div>
          )}
          {claim.claim_type === 'new' && claim.ocr_status && <OcrAnalysisBox claim={claim} />}
          <div className="form-g">
            <label className="lbl">Admin Remark <span style={{ color: '#f87171' }}>*</span></label>
            <textarea className="inp" rows={3} value={remark} onChange={e => setRemark(e.target.value)} placeholder="Explain decision…" style={{ resize: 'vertical' }} />
          </div>
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec"  onClick={onClose} disabled={submitting}>Cancel</button>
          <button className="btn btn-dan"  onClick={() => resolve('reject')}  disabled={submitting}>{submitting ? '…' : '✕ Reject'}</button>
          <button className="btn btn-suc"  onClick={() => resolve('approve')} disabled={submitting}>{submitting ? '…' : '✓ Approve'}</button>
        </div>
      </div>
    </div>
  );
}

const STATUS_OPTS = ['all','claimed','unregistered','stolen','pending_claim'];

export default function AdminVehicles() {
  const showToast = useToast();
  const [vehicles,   setVehicles]   = useState([]);
  const [claims,     setClaims]     = useState([]);
  const [resolvedClaims, setResolvedClaims] = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [tab,        setTab]        = useState('vehicles');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search,     setSearch]     = useState('');
  const [selected,   setSelected]   = useState(null);
  const [reviewClaim, setReviewClaim] = useState(null);
  const [toggling,   setToggling]   = useState(null);

  const loadVehicles = useCallback(() => {
    setLoading(true);
    const params = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
    api.get(`/api/admin/vehicles${params}`)
      .then(r => setVehicles(r.data?.data?.vehicles ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [statusFilter]);

  const loadClaims = useCallback(() => {
    setLoading(true);
    api.get('/api/admin/vehicle-claims')
      .then(r => setClaims(r.data?.data?.claims ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const loadResolvedClaims = useCallback(() => {
    setLoading(true);
    api.get('/api/admin/vehicle-claims/resolved')
      .then(r => setResolvedClaims(r.data?.data?.claims ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (tab === 'vehicles') loadVehicles();
    else if (tab === 'claims') loadClaims();
    else loadResolvedClaims();
  }, [tab, loadVehicles, loadClaims, loadResolvedClaims]);

  async function toggleStolen(vehicle) {
    const newStatus = vehicle.status === 'stolen' ? 'claimed' : 'stolen';
    setToggling(vehicle.vehicle_id);
    try {
      await api.put(`/api/admin/vehicles/${vehicle.vehicle_id}/status`, { status: newStatus });
      showToast(`Vehicle marked as ${newStatus}`, 'success');
      loadVehicles();
    } catch (ex) {
      showToast(ex.response?.data?.message ?? 'Failed', 'error');
    } finally {
      setToggling(null);
    }
  }

  const filtered = vehicles.filter(v => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return v.vehicle_number?.toLowerCase().includes(q) || v.owner_name?.toLowerCase().includes(q);
  });

  return (
    <div>
      <div className="ph">
        <h1>🚗 Vehicles</h1>
        <p>All registered vehicles and ownership claims</p>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className={`btn btn-sm ${tab === 'vehicles' ? 'btn-primary' : 'btn-sec'}`} onClick={() => setTab('vehicles')}>
            Vehicles ({vehicles.length})
          </button>
          <button className={`btn btn-sm ${tab === 'claims' ? 'btn-primary' : 'btn-sec'}`} onClick={() => setTab('claims')}>
            Pending Claims {claims.length > 0 && `(${claims.length})`}
          </button>
          <button className={`btn btn-sm ${tab === 'resolved' ? 'btn-primary' : 'btn-sec'}`} onClick={() => setTab('resolved')}>
            Resolved Claims
          </button>
          {tab === 'vehicles' && (
            <>
              <input className="si" style={{ flex: '1 1 180px', minWidth: 150 }} placeholder="Search by plate or owner…" value={search} onChange={e => setSearch(e.target.value)} />
              <div style={{ display: 'flex', gap: 6 }}>
                {STATUS_OPTS.map(s => (
                  <button key={s} className={`btn btn-sm ${statusFilter === s ? 'btn-primary' : 'btn-sec'}`} onClick={() => setStatusFilter(s)}>
                    {s === 'all' ? 'All' : s.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ color: 'var(--text2)', fontSize: 13, padding: 16 }}>Loading…</div>
        ) : tab === 'vehicles' ? (
          filtered.length === 0 ? (
            <div className="empty"><div className="ei">🚗</div><p>No vehicles found</p></div>
          ) : (
            <div className="tbl-wrap">
              <table>
                <thead>
                  <tr><th>Plate</th><th>Type</th><th>Status</th><th>Owner</th><th>Jurisdiction</th><th>Pending</th><th>Total</th><th></th></tr>
                </thead>
                <tbody>
                  {filtered.map(v => (
                    <tr key={v.vehicle_id} style={{ cursor: 'pointer' }} onClick={() => setSelected(v)}>
                      <td style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700 }}>{v.vehicle_number}</td>
                      <td style={{ fontSize: 12, textTransform: 'capitalize' }}>{v.vehicle_type}</td>
                      <td><Badge status={v.status === 'claimed' ? 'active' : v.status === 'stolen' ? 'stolen' : v.status === 'pending_claim' ? 'pending' : 'unclaimed'} label={v.status} /></td>
                      <td style={{ fontSize: 12 }}>{v.owner_name ?? '—'}</td>
                      <td style={{ fontSize: 12 }}>{v.jurisdiction_name ?? '—'}</td>
                      <td className="tb" style={{ color: v.pending_challans > 0 ? '#f87171' : 'var(--text2)' }}>{v.pending_challans}</td>
                      <td className="tb">{v.total_challans}</td>
                      <td onClick={e => e.stopPropagation()}>
                        <button
                          className={`btn btn-sm ${v.status === 'stolen' ? 'btn-suc' : 'btn-dan'}`}
                          disabled={toggling === v.vehicle_id}
                          onClick={() => toggleStolen(v)}
                        >
                          {toggling === v.vehicle_id ? '…' : v.status === 'stolen' ? 'Unflag' : '🚨 Flag Stolen'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === 'claims' ? (
          claims.length === 0 ? (
            <div className="empty"><div className="ei">✅</div><p>No pending vehicle claims</p></div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {claims.map(c => (
                <div key={c.id} style={{ background: 'var(--bg3)', borderRadius: 10, padding: '14px 16px', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{c.vehicle_number}</div>
                    <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                      {c.claim_type === 'new' ? '📄 New Registration Claim' : '🔑 Chassis Match Claim'} ·
                      By <strong>{c.user_name}</strong> · {fmtDate(c.created_at)}
                    </div>
                    {c.chassis_last4 && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>Chassis last 4: {c.chassis_last4}</div>}
                    {c.claim_type === 'new' && c.ocr_status && (
                      <div style={{ marginTop: 6 }}>
                        {c.ocr_status === 'failed' ? (
                          <span className="badge bc">🔍 OCR: not extracted</span>
                        ) : c.chassis_match === false ? (
                          <span className="badge bu">🔍 OCR: mismatch</span>
                        ) : (
                          <span className="badge ba">🔍 OCR: extracted</span>
                        )}
                      </div>
                    )}
                  </div>
                  <button className="btn btn-warn btn-sm" onClick={() => setReviewClaim(c)}>
                    Review
                  </button>
                </div>
              ))}
            </div>
          )
        ) : (
          resolvedClaims.length === 0 ? (
            <div className="empty"><div className="ei">📋</div><p>No resolved claims yet</p></div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {resolvedClaims.map(c => (
                <div key={c.id} style={{ background: 'var(--bg3)', borderRadius: 10, padding: '14px 16px', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{c.vehicle_number}</div>
                    <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                      {c.claim_type === 'new' ? '📄 New Registration Claim' : '🔑 Chassis Match Claim'} ·
                      By <strong>{c.user_name}</strong> · {fmtDate(c.reviewed_at ?? c.created_at)}
                    </div>
                    {c.admin_remark && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{c.admin_remark}</div>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Badge status={c.status === 'approved' ? 'active' : 'unpaid'} label={c.status} />
                    {c.auto_approved ? (
                      <span className="badge ba">🤖 Auto-approved via OCR</span>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--text3)' }}>{c.reviewer_name ?? '—'}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {selected   && <VehicleDetailModal vehicle={selected}    onClose={() => setSelected(null)} />}
      {reviewClaim && <ClaimReviewModal  claim={reviewClaim}   onClose={() => setReviewClaim(null)} onResolved={loadClaims} />}
    </div>
  );
}
