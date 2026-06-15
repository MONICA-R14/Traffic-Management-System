import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import Badge from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';

function AddJurisdictionModal({ onClose, onCreated }) {
  const showToast = useToast();
  const [form, setForm] = useState({ name: '', city: '', state: '' });
  const [saving, setSaving] = useState(false);
  const [err,    setErr]    = useState('');

  async function save(e) {
    e.preventDefault();
    if (!form.name.trim()) { setErr('Name is required'); return; }
    setSaving(true); setErr('');
    try {
      await api.post('/api/admin/jurisdictions', { name: form.name.trim(), city: form.city.trim() || undefined, state: form.state.trim() || undefined });
      showToast('Jurisdiction created', 'success');
      onCreated(); onClose();
    } catch (ex) {
      setErr(ex.response?.data?.message ?? 'Failed');
    } finally { setSaving(false); }
  }

  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 380 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd"><span className="modal-title">🗺️ Add Jurisdiction</span><button className="modal-cls" onClick={onClose}>✕</button></div>
        <div className="modal-bd">
          <form onSubmit={save}>
            {[['name','Name *','e.g. Chennai North'],['city','City','Chennai'],['state','State','Tamil Nadu']].map(([k,l,ph]) => (
              <div className="form-g" key={k} style={{ marginBottom: 10 }}>
                <label className="lbl">{l}</label>
                <input className="inp" placeholder={ph} value={form[k]} onChange={e => setForm(p => ({ ...p, [k]: e.target.value }))} />
              </div>
            ))}
            {err && <div className="alert-b alert-d">{err}</div>}
          </form>
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? '…' : 'Create'}</button>
        </div>
      </div>
    </div>
  );
}

function AddViolationModal({ onClose, onCreated }) {
  const showToast = useToast();
  const [form, setForm] = useState({ violation_code: '', violation_name: '', base_fine: '', severity: 'minor' });
  const [saving, setSaving] = useState(false);
  const [err,    setErr]    = useState('');

  async function save(e) {
    e.preventDefault();
    if (!form.violation_code.trim() || !form.violation_name.trim() || !form.base_fine) { setErr('All fields required'); return; }
    setSaving(true); setErr('');
    try {
      await api.post('/api/admin/violations', {
        violation_code: form.violation_code.trim().toUpperCase(),
        violation_name: form.violation_name.trim(),
        base_fine: Number(form.base_fine),
        severity: form.severity,
      });
      showToast('Violation added', 'success');
      onCreated(); onClose();
    } catch (ex) {
      setErr(ex.response?.data?.message ?? 'Failed');
    } finally { setSaving(false); }
  }

  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd"><span className="modal-title">⚠️ Add Violation</span><button className="modal-cls" onClick={onClose}>✕</button></div>
        <div className="modal-bd">
          <form onSubmit={save}>
            {[
              { k: 'violation_code', l: 'Code *',       ph: 'MV-101',       t: 'text'   },
              { k: 'violation_name', l: 'Name *',        ph: 'Overspeeding', t: 'text'   },
              { k: 'base_fine',      l: 'Base Fine (₹)*', ph: '500',         t: 'number' },
            ].map(({ k, l, ph, t }) => (
              <div className="form-g" key={k} style={{ marginBottom: 10 }}>
                <label className="lbl">{l}</label>
                <input className="inp" type={t} placeholder={ph} value={form[k]} onChange={e => setForm(p => ({ ...p, [k]: e.target.value }))} />
              </div>
            ))}
            <div className="form-g" style={{ marginBottom: 10 }}>
              <label className="lbl">Severity *</label>
              <select className="inp" value={form.severity} onChange={e => setForm(p => ({ ...p, severity: e.target.value }))}>
                {['minor','major','critical'].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            {err && <div className="alert-b alert-d">{err}</div>}
          </form>
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? '…' : 'Add Violation'}</button>
        </div>
      </div>
    </div>
  );
}

function SetFineModal({ jurisdiction, violations, onClose, onSaved }) {
  const showToast = useToast();
  const [violationId, setViolationId] = useState('');
  const [baseFine,    setBaseFine]    = useState('');
  const [saving,      setSaving]      = useState(false);
  const [err,         setErr]         = useState('');

  async function save() {
    if (!violationId || !baseFine) { setErr('All fields required'); return; }
    setSaving(true); setErr('');
    try {
      await api.put(`/api/admin/jurisdictions/${jurisdiction.jurisdiction_id}/fines`, {
        violation_id: Number(violationId),
        base_fine: Number(baseFine),
      });
      showToast('Fine set', 'success');
      onSaved(); onClose();
    } catch (ex) {
      setErr(ex.response?.data?.message ?? 'Failed');
    } finally { setSaving(false); }
  }

  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 380 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <span className="modal-title">💰 Set Fine — {jurisdiction.name}</span>
          <button className="modal-cls" onClick={onClose}>✕</button>
        </div>
        <div className="modal-bd">
          <div className="form-g" style={{ marginBottom: 10 }}>
            <label className="lbl">Violation</label>
            <select className="inp" value={violationId} onChange={e => setViolationId(e.target.value)}>
              <option value="">— Select —</option>
              {violations.map(v => <option key={v.violation_id} value={v.violation_id}>{v.violation_name} (₹{v.base_fine})</option>)}
            </select>
          </div>
          <div className="form-g">
            <label className="lbl">Custom Base Fine (₹)</label>
            <input className="inp" type="number" placeholder="e.g. 750" value={baseFine} onChange={e => setBaseFine(e.target.value)} />
          </div>
          {err && <div className="alert-b alert-d" style={{ marginTop: 8 }}>{err}</div>}
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? '…' : 'Save Fine'}</button>
        </div>
      </div>
    </div>
  );
}

export default function AdminSettings() {
  const showToast = useToast();
  const [jurisdictions, setJurisdictions] = useState([]);
  const [violations,    setViolations]    = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [showAddJ,      setShowAddJ]      = useState(false);
  const [showAddV,      setShowAddV]      = useState(false);
  const [setFineFor,    setSetFineFor]    = useState(null);
  const [editV,         setEditV]         = useState(null); // { violation_id, field, value }
  const [saving,        setSaving]        = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.get('/api/admin/jurisdictions').then(r => setJurisdictions(r.data?.data?.jurisdictions ?? [])).catch(() => {}),
      api.get('/api/admin/violations').then(r => setViolations(r.data?.data?.violations ?? [])).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function updateViolation(id, field, value) {
    setSaving(id);
    try {
      await api.put(`/api/admin/violations/${id}`, { [field]: value });
      showToast('Violation updated', 'success');
      load();
    } catch (ex) {
      showToast(ex.response?.data?.message ?? 'Failed', 'error');
    } finally {
      setSaving(null);
      setEditV(null);
    }
  }

  const SMAP = { minor: 'neutral', major: 'warning', critical: 'unpaid' };

  return (
    <div>
      <div className="ph">
        <h1>⚙️ Settings</h1>
        <p>Manage jurisdictions, violations, and system configuration</p>
      </div>

      {/* Jurisdictions */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-hd">
          <span className="card-title">🗺️ Jurisdictions</span>
          <button className="btn btn-primary btn-sm" onClick={() => setShowAddJ(true)}>+ Add</button>
        </div>
        {loading ? (
          <div style={{ fontSize: 13, color: 'var(--text2)', padding: 8 }}>Loading…</div>
        ) : jurisdictions.length === 0 ? (
          <div className="empty"><div className="ei">🗺️</div><p>No jurisdictions yet</p></div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>#ID</th><th>Name</th><th>City</th><th>State</th><th></th></tr></thead>
              <tbody>
                {jurisdictions.map(j => (
                  <tr key={j.jurisdiction_id}>
                    <td className="tb">{j.jurisdiction_id}</td>
                    <td style={{ fontWeight: 600 }}>{j.name}</td>
                    <td style={{ fontSize: 12 }}>{j.city ?? '—'}</td>
                    <td style={{ fontSize: 12 }}>{j.state ?? '—'}</td>
                    <td>
                      <button className="btn btn-sec btn-sm" onClick={() => setSetFineFor(j)}>
                        Set Violation Fine
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Violations */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-hd">
          <span className="card-title">⚠️ Violations</span>
          <button className="btn btn-primary btn-sm" onClick={() => setShowAddV(true)}>+ Add</button>
        </div>
        {loading ? (
          <div style={{ fontSize: 13, color: 'var(--text2)', padding: 8 }}>Loading…</div>
        ) : violations.length === 0 ? (
          <div className="empty"><div className="ei">⚠️</div><p>No violations yet</p></div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Code</th><th>Name</th><th>Base Fine</th><th>Severity</th><th></th></tr></thead>
              <tbody>
                {violations.map(v => (
                  <tr key={v.violation_id}>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{v.violation_code}</td>
                    <td style={{ fontSize: 13 }}>{v.violation_name}</td>
                    <td>
                      {editV?.violation_id === v.violation_id && editV.field === 'base_fine' ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input
                            className="inp"
                            type="number"
                            style={{ width: 80, padding: '4px 8px', fontSize: 12 }}
                            defaultValue={v.base_fine}
                            onKeyDown={e => {
                              if (e.key === 'Enter') updateViolation(v.violation_id, 'base_fine', Number(e.target.value));
                              if (e.key === 'Escape') setEditV(null);
                            }}
                            autoFocus
                          />
                          <button className="btn btn-suc btn-sm" onClick={e => updateViolation(v.violation_id, 'base_fine', Number(e.target.closest('tr').querySelector('input').value))} disabled={saving === v.violation_id}>✓</button>
                          <button className="btn btn-sec btn-sm" onClick={() => setEditV(null)}>✕</button>
                        </div>
                      ) : (
                        <span style={{ cursor: 'pointer', borderBottom: '1px dashed var(--text3)' }} onClick={() => setEditV({ violation_id: v.violation_id, field: 'base_fine' })}>
                          ₹{v.base_fine}
                        </span>
                      )}
                    </td>
                    <td>
                      <select
                        className="inp"
                        style={{ padding: '3px 8px', fontSize: 12, width: 'auto' }}
                        value={v.severity}
                        onChange={e => updateViolation(v.violation_id, 'severity', e.target.value)}
                      >
                        {['minor','major','critical'].map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                    <td>
                      <Badge status={SMAP[v.severity] ?? 'neutral'} label={v.severity} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* System Info */}
      <div className="card">
        <div className="card-hd"><span className="card-title">🖥️ System</span></div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
          {[
            ['Platform', 'Node.js / Express'],
            ['Database', 'MySQL 8'],
            ['Frontend', 'React 18 + Vite'],
            ['Auth',     'JWT HS256'],
            ['Version',  'TrafficOS 1.0'],
            ['API Base', '/api/*'],
          ].map(([label, val]) => (
            <div key={label} style={{ background: 'var(--bg3)', borderRadius: 8, padding: '10px 12px' }}>
              <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 3 }}>{label}</div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{val}</div>
            </div>
          ))}
        </div>
      </div>

      {showAddJ  && <AddJurisdictionModal onClose={() => setShowAddJ(false)} onCreated={load} />}
      {showAddV  && <AddViolationModal    onClose={() => setShowAddV(false)} onCreated={load} />}
      {setFineFor && <SetFineModal jurisdiction={setFineFor} violations={violations} onClose={() => setSetFineFor(null)} onSaved={load} />}
    </div>
  );
}
