import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import Badge from '../../components/ui/Badge';
import { fmtDate } from '../../utils/format';

function ConfirmDialog({ message, onConfirm, onCancel }) {
  return (
    <div className="modal-ov" onClick={onCancel}>
      <div className="modal" style={{ maxWidth: 380 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd"><span className="modal-title">Confirm</span></div>
        <div className="modal-bd" style={{ textAlign: 'center', padding: '24px 20px' }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>⚠️</div>
          <p style={{ color: 'var(--text2)', lineHeight: 1.5 }}>{message}</p>
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec" onClick={onCancel}>Cancel</button>
          <button className="btn btn-dan" onClick={onConfirm}>Unlink</button>
        </div>
      </div>
    </div>
  );
}

function LinkVehicleModal({ onClose, onLinked, alreadyCount }) {
  const [plate, setPlate]         = useState('');
  const [found, setFound]         = useState(null);
  const [searching, setSearching] = useState(false);
  const [err, setErr]             = useState('');
  const [linking, setLinking]     = useState(false);

  async function doSearch(e) {
    e.preventDefault();
    if (!plate.trim()) return;
    setErr(''); setFound(null); setSearching(true);
    try {
      const r = await api.post('/api/user/vehicles', { vehicle_number: plate.trim().toUpperCase() });
      if (r.data?.success) {
        onLinked(r.data.data.vehicle);
        onClose();
      }
    } catch (ex) {
      const msg = ex.response?.data?.message ?? 'Error';
      if (msg.toLowerCase().includes('not found')) setErr('Vehicle not found in system.');
      else if (msg.toLowerCase().includes('already')) setErr('Vehicle is already linked to your account.');
      else setErr(msg);
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <span className="modal-title">🔗 Link a Vehicle</span>
          <button className="modal-cls" onClick={onClose}>✕</button>
        </div>
        <div className="modal-bd">
          {alreadyCount >= 2 ? (
            <div className="alert-b alert-d">You have reached the maximum of 2 linked vehicles. Unlink one before adding another.</div>
          ) : (
            <form onSubmit={doSearch}>
              <div className="form-g">
                <label className="lbl">Vehicle Number</label>
                <input
                  className="inp"
                  placeholder="e.g. TN10AB1234"
                  value={plate}
                  onChange={e => { setPlate(e.target.value.toUpperCase()); setErr(''); setFound(null); }}
                  style={{ textTransform: 'uppercase', letterSpacing: 1 }}
                />
              </div>
              {err && <div className="alert-b alert-d" style={{ marginTop: 8 }}>{err}</div>}
              <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 8 }}>
                The vehicle must already exist in the traffic management database. Enter the exact registered number.
              </p>
            </form>
          )}
        </div>
        {alreadyCount < 2 && (
          <div className="modal-ft">
            <button className="btn btn-sec" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" onClick={doSearch} disabled={searching || !plate.trim()}>
              {searching ? 'Searching…' : 'Link Vehicle'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ClaimByMatchModal({ onClose, onClaimed }) {
  const [plate, setPlate]       = useState('');
  const [chassis4, setChassis4] = useState('');
  const [loading, setLoading]   = useState(false);
  const [err, setErr]           = useState('');

  async function submit(e) {
    e.preventDefault();
    if (!plate.trim() || chassis4.length !== 4) { setErr('Enter plate and last 4 digits of chassis.'); return; }
    setErr(''); setLoading(true);
    try {
      const r = await api.post('/api/user/vehicle-claims/match', {
        vehicle_number: plate.trim().toUpperCase(),
        chassis_last4: chassis4.trim(),
      });
      if (r.data?.success) { onClaimed(); onClose(); }
      else setErr(r.data?.message ?? 'Claim failed');
    } catch (ex) {
      setErr(ex.response?.data?.message ?? 'Claim failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <span className="modal-title">🔑 Claim by Chassis Match</span>
          <button className="modal-cls" onClick={onClose}>✕</button>
        </div>
        <div className="modal-bd">
          <p style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 12 }}>
            If your vehicle is in the system as "unclaimed", enter your plate number and the last 4 digits of the chassis to claim ownership.
          </p>
          <form onSubmit={submit}>
            <div className="form-g">
              <label className="lbl">Vehicle Number</label>
              <input className="inp" value={plate} onChange={e => setPlate(e.target.value.toUpperCase())} placeholder="TN10AB1234" />
            </div>
            <div className="form-g" style={{ marginTop: 10 }}>
              <label className="lbl">Last 4 digits of Chassis Number</label>
              <input className="inp" value={chassis4} onChange={e => setChassis4(e.target.value)} maxLength={4} placeholder="e.g. 5678" />
            </div>
            {err && <div className="alert-b alert-d" style={{ marginTop: 8 }}>{err}</div>}
          </form>
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={loading}>
            {loading ? 'Submitting…' : 'Claim Vehicle'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ClaimNewModal({ onClose, onClaimed }) {
  const [form, setForm] = useState({ vehicle_number: '', vehicle_type: '4-wheeler', chassis_number: '' });
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  function setF(key, val) { setForm(p => ({ ...p, [key]: val })); }

  async function submit(e) {
    e.preventDefault();
    if (!form.vehicle_number.trim() || !form.chassis_number.trim() || !file) {
      setErr('All fields and RC document are required.');
      return;
    }
    setErr(''); setLoading(true);
    try {
      const fd = new FormData();
      fd.append('vehicle_number', form.vehicle_number.trim().toUpperCase());
      fd.append('vehicle_type', form.vehicle_type);
      fd.append('chassis_number', form.chassis_number.trim().toUpperCase());
      fd.append('rc_document', file);
      const r = await api.post('/api/user/vehicle-claims/new', fd, { headers: { 'Content-Type': undefined } });
      if (r.data?.success) {
        onClaimed({ auto_approved: !!r.data?.data?.auto_approved, vehicle_number: r.data?.data?.vehicle_number });
        onClose();
      } else setErr(r.data?.message ?? 'Claim failed');
    } catch (ex) {
      setErr(ex.response?.data?.message ?? 'Claim submission failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <span className="modal-title">📄 Register New Vehicle Claim</span>
          <button className="modal-cls" onClick={onClose}>✕</button>
        </div>
        <div className="modal-bd">
          <p style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 12 }}>
            Submit this form to register a vehicle not yet in the system. An admin will review your RC document.
          </p>
          <form onSubmit={submit}>
            <div className="form-g">
              <label className="lbl">Vehicle Number</label>
              <input className="inp" value={form.vehicle_number} onChange={e => setF('vehicle_number', e.target.value.toUpperCase())} placeholder="TN10AB1234" />
            </div>
            <div className="form-g" style={{ marginTop: 10 }}>
              <label className="lbl">Vehicle Type</label>
              <select className="inp" value={form.vehicle_type} onChange={e => setF('vehicle_type', e.target.value)}>
                {['2-wheeler', '4-wheeler', 'commercial'].map(t => (
                  <option key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>
                ))}
              </select>
            </div>
            <div className="form-g" style={{ marginTop: 10 }}>
              <label className="lbl">Full Chassis Number</label>
              <input className="inp" value={form.chassis_number} onChange={e => setF('chassis_number', e.target.value.toUpperCase())} placeholder="MA3FJEB1S00123456" />
            </div>
            <div className="form-g" style={{ marginTop: 10 }}>
              <label className="lbl">RC Document (PDF, JPG, PNG · max 5MB)</label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={e => setFile(e.target.files[0] ?? null)}
                style={{ color: 'var(--text1)', fontSize: 13 }}
              />
            </div>
            {err && <div className="alert-b alert-d" style={{ marginTop: 8 }}>{err}</div>}
            {loading && (
              <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 8 }}>
                ⏳ Claim submitted — processing document…
              </div>
            )}
          </form>
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec" onClick={onClose} disabled={loading}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={loading}>
            {loading ? 'Processing…' : 'Submit Claim'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MyVehicles() {
  const [vehicles, setVehicles]   = useState([]);
  const [loading, setLoading]     = useState(true);
  const [modal, setModal]         = useState(null); // 'link' | 'claimA' | 'claimB' | null
  const [confirmId, setConfirmId] = useState(null);
  const [toast, setToast]         = useState('');
  const [toastType, setToastType] = useState('ts');

  const load = useCallback(() => {
    setLoading(true);
    api.get('/api/user/vehicles')
      .then(r => setVehicles(r.data?.data?.vehicles ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  function showToast(msg, type = 'ts') {
    setToast(msg);
    setToastType(type);
    setTimeout(() => setToast(''), 4000);
  }

  async function doUnlink() {
    if (!confirmId) return;
    try {
      await api.delete(`/api/user/vehicles/${confirmId}`);
      showToast('Vehicle unlinked.');
      load();
    } catch (ex) {
      showToast(ex.response?.data?.message ?? 'Unlink failed');
    } finally {
      setConfirmId(null);
    }
  }

  const stolenVehicles = vehicles.filter(v => v.status === 'stolen');

  return (
    <div>
      {toast && <div className={`toast ${toastType}`} style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999 }}>{toast}</div>}

      <div className="ph">
        <h1>🚗 My Vehicles</h1>
        <p>Manage vehicles linked to your account (max 2)</p>
      </div>

      {stolenVehicles.length > 0 && (
        <div className="alert-b alert-d" style={{ marginBottom: 12 }}>
          🚨 <strong>Stolen vehicle alert:</strong> {stolenVehicles.map(v => v.vehicle_number).join(', ')} has been flagged as stolen. Please contact traffic police immediately.
        </div>
      )}

      {/* Action bar */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <button className="btn btn-primary" onClick={() => setModal('link')} disabled={vehicles.length >= 2}>
            🔗 Link Existing Vehicle
          </button>
          <button className="btn btn-sec" onClick={() => setModal('claimA')}>
            🔑 Claim by Chassis Match
          </button>
          <button className="btn btn-sec" onClick={() => setModal('claimB')}>
            📄 Register New Claim
          </button>
          <span style={{ fontSize: 12, color: 'var(--text3)', marginLeft: 'auto' }}>
            {vehicles.length}/2 vehicles linked
          </span>
        </div>
      </div>

      {loading ? (
        <div style={{ color: 'var(--text2)', fontSize: 13, padding: 16 }}>Loading…</div>
      ) : vehicles.length === 0 ? (
        <div className="card">
          <div className="empty">
            <div className="ei">🚗</div>
            <p>No vehicles linked yet</p>
            <button className="btn btn-primary" style={{ marginTop: 8 }} onClick={() => setModal('link')}>
              Link Your First Vehicle
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
          {vehicles.map(v => (
            <div key={v.vehicle_id} className="card" style={{ position: 'relative' }}>
              {v.status === 'stolen' && (
                <div style={{
                  position: 'absolute', top: 0, left: 0, right: 0,
                  background: 'rgba(239,68,68,0.2)', borderTopLeftRadius: 12, borderTopRightRadius: 12,
                  padding: '6px 14px', fontSize: 12, fontWeight: 700, color: '#fca5a5',
                }}>
                  🚨 REPORTED STOLEN
                </div>
              )}
              <div style={{ paddingTop: v.status === 'stolen' ? 28 : 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontFamily: 'monospace', fontSize: 22, fontWeight: 800, letterSpacing: 2, color: 'var(--text1)' }}>
                      {v.vehicle_number}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text2)', textTransform: 'capitalize', marginTop: 2 }}>
                      {v.vehicle_type}
                    </div>
                  </div>
                  <Badge
                    status={v.status === 'claimed' ? 'active' : v.status === 'stolen' ? 'stolen' : 'unclaimed'}
                    label={v.status}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--text3)' }}>Chassis (last 4)</div>
                    <div style={{ fontSize: 13, color: 'var(--text2)', fontFamily: 'monospace' }}>
                      ···{String(v.chassis_number ?? '????').slice(-4)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--text3)' }}>Linked On</div>
                    <div style={{ fontSize: 13, color: 'var(--text2)' }}>{fmtDate(v.linked_at)}</div>
                  </div>
                </div>
                <button
                  className="btn btn-dan btn-sm"
                  style={{ width: '100%' }}
                  onClick={() => setConfirmId(v.vehicle_id)}
                >
                  Unlink Vehicle
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      {modal === 'link' && (
        <LinkVehicleModal
          alreadyCount={vehicles.length}
          onClose={() => setModal(null)}
          onLinked={() => { load(); showToast('Vehicle linked!'); }}
        />
      )}
      {modal === 'claimA' && (
        <ClaimByMatchModal
          onClose={() => setModal(null)}
          onClaimed={() => { load(); showToast('Claim submitted. Awaiting admin approval.'); }}
        />
      )}
      {modal === 'claimB' && (
        <ClaimNewModal
          onClose={() => setModal(null)}
          onClaimed={(result) => {
            load();
            if (result?.auto_approved) {
              showToast(`✅ Claim approved automatically! Vehicle ${result.vehicle_number ?? ''} linked to your account.`, 'ts');
            } else {
              showToast('⏳ Claim submitted for admin review. You’ll be notified when approved.', 'tw');
            }
          }}
        />
      )}
      {confirmId && (
        <ConfirmDialog
          message="Are you sure you want to unlink this vehicle? You can re-link it later."
          onConfirm={doUnlink}
          onCancel={() => setConfirmId(null)}
        />
      )}
    </div>
  );
}
