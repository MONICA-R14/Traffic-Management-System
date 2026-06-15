import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import Badge from '../../components/ui/Badge';
import { fmtDate } from '../../utils/format';
import { useToast } from '../../components/ui/Toast';

function AddOfficerModal({ jurisdictions, onClose, onCreated }) {
  const showToast = useToast();
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', jurisdiction_id: '' });
  const [saving, setSaving] = useState(false);
  const [err,    setErr]    = useState('');
  const [badge,  setBadge]  = useState('TNP-????');

  function setF(k, v) { setForm(p => ({ ...p, [k]: v })); setErr(''); }

  // Preview a random badge number
  useEffect(() => {
    const n = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    setBadge(`TNP-${n}`);
  }, []);

  async function save(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.password.trim()) {
      setErr('Name, email, and password are required.'); return;
    }
    setSaving(true); setErr('');
    try {
      const r = await api.post('/api/admin/officers', {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim() || undefined,
        jurisdiction_id: form.jurisdiction_id ? Number(form.jurisdiction_id) : undefined,
      });
      showToast(`Officer created — badge ${r.data?.data?.officer?.badge_number}`, 'success');
      onCreated();
      onClose();
    } catch (ex) {
      setErr(ex.response?.data?.message ?? 'Creation failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <span className="modal-title">👮 Add Officer</span>
          <button className="modal-cls" onClick={onClose}>✕</button>
        </div>
        <div className="modal-bd">
          <div style={{ background: 'var(--bg3)', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: 'var(--text2)' }}>
            Badge number auto-generated · Preview: <code style={{ color: 'var(--tc)' }}>{badge}</code>
          </div>
          <form onSubmit={save}>
            {[
              { key: 'name',     label: 'Full Name *',    type: 'text',     placeholder: 'Officer Name' },
              { key: 'email',    label: 'Email *',         type: 'email',    placeholder: 'officer@email.com' },
              { key: 'password', label: 'Password *',      type: 'password', placeholder: '••••••••' },
              { key: 'phone',    label: 'Phone',            type: 'tel',      placeholder: '+91 9XXXXXXXXX' },
            ].map(f => (
              <div className="form-g" key={f.key} style={{ marginBottom: 10 }}>
                <label className="lbl">{f.label}</label>
                <input className="inp" type={f.type} placeholder={f.placeholder} value={form[f.key]}
                  onChange={e => setF(f.key, e.target.value)} />
              </div>
            ))}
            <div className="form-g" style={{ marginBottom: 10 }}>
              <label className="lbl">Jurisdiction</label>
              <select className="inp" value={form.jurisdiction_id} onChange={e => setF('jurisdiction_id', e.target.value)}>
                <option value="">— None —</option>
                {jurisdictions.map(j => <option key={j.jurisdiction_id} value={j.jurisdiction_id}>{j.name}</option>)}
              </select>
            </div>
            {err && <div className="alert-b alert-d" style={{ marginTop: 8 }}>{err}</div>}
          </form>
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Creating…' : 'Create Officer'}</button>
        </div>
      </div>
    </div>
  );
}

function OfficerDetailModal({ officer, analytics, jurisdictions, onClose, onUpdated }) {
  const showToast = useToast();
  const [newJurisdiction, setNewJurisdiction] = useState(String(officer.jurisdiction_id ?? ''));
  const [saving, setSaving] = useState(false);
  const analytics_data = analytics.find(a => a.user_id === officer.user_id);

  async function assignJurisdiction() {
    if (!newJurisdiction) return;
    setSaving(true);
    try {
      await api.put(`/api/admin/officers/${officer.user_id}/jurisdiction`, { jurisdiction_id: Number(newJurisdiction) });
      showToast('Jurisdiction updated', 'success');
      onUpdated();
    } catch (ex) {
      showToast(ex.response?.data?.message ?? 'Failed', 'error');
    } finally {
      setSaving(false);
    }
  }

  function pct(n) { return n != null ? (Number(n) * 100).toFixed(1) + '%' : '—'; }

  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <span className="modal-title">👮 {officer.name}</span>
          <button className="modal-cls" onClick={onClose}>✕</button>
        </div>
        <div className="modal-bd">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
            {[
              ['Badge',  officer.badge_number ?? '—'],
              ['Email',  officer.email],
              ['Phone',  officer.phone ?? '—'],
              ['Status', null],
              ['Joined', fmtDate(officer.created_at)],
            ].map(([label, val]) => (
              <div key={label}>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>{label}</div>
                {label === 'Status'
                  ? <Badge status={officer.is_active ? 'active' : 'inactive'} label={officer.is_active ? 'Active' : 'Inactive'} />
                  : <div style={{ fontSize: 13 }}>{val}</div>}
              </div>
            ))}
          </div>

          {analytics_data && (
            <div style={{ background: 'var(--bg3)', borderRadius: 10, padding: '12px 14px', marginBottom: 14 }}>
              <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Performance Analytics</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                {[
                  ['Challans',    analytics_data.total_challans],
                  ['Cancel Rate', pct(analytics_data.cancellation_rate)],
                  ['Dispute Acc.',pct(analytics_data.dispute_acceptance_rate)],
                  ['Anomalies',   analytics_data.anomaly_count],
                  ['Risk Score',  analytics_data.risk_score],
                  ['Risk Level',  null],
                ].map(([label, val]) => (
                  <div key={label}>
                    <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>{label}</div>
                    {label === 'Risk Level'
                      ? <Badge status={analytics_data.risk_level === 'HIGH' ? 'unpaid' : analytics_data.risk_level === 'MEDIUM' ? 'pending' : 'active'} label={analytics_data.risk_level} />
                      : <div style={{ fontSize: 13, fontWeight: 600 }}>{val}</div>}
                  </div>
                ))}
              </div>
              {/* Risk score bar */}
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>Risk Score ({analytics_data.risk_score})</div>
                <div style={{ height: 8, background: 'var(--bg1)', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', borderRadius: 4, width: `${Math.min(analytics_data.risk_score, 100)}%`,
                    background: analytics_data.risk_level === 'HIGH' ? '#ef4444' : analytics_data.risk_level === 'MEDIUM' ? '#f59e0b' : '#10b981',
                    transition: 'width 0.5s',
                  }} />
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
            <div className="form-g" style={{ flex: 1, marginBottom: 0 }}>
              <label className="lbl">Assign Jurisdiction</label>
              <select className="inp" value={newJurisdiction} onChange={e => setNewJurisdiction(e.target.value)}>
                <option value="">— None —</option>
                {jurisdictions.map(j => <option key={j.jurisdiction_id} value={j.jurisdiction_id}>{j.name}</option>)}
              </select>
            </div>
            <button className="btn btn-primary btn-sm" onClick={assignJurisdiction} disabled={saving || !newJurisdiction}>
              {saving ? '…' : 'Assign'}
            </button>
          </div>
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export default function AdminOfficers() {
  const showToast = useToast();
  const [officers,      setOfficers]      = useState([]);
  const [analytics,     setAnalytics]     = useState([]);
  const [jurisdictions, setJurisdictions] = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [search,        setSearch]        = useState('');
  const [showAdd,       setShowAdd]       = useState(false);
  const [detailOfficer, setDetailOfficer] = useState(null);
  const [toggling,      setToggling]      = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.get('/api/admin/officers').then(r => setOfficers(r.data?.data?.officers ?? [])).catch(() => {}),
      api.get('/api/admin/analytics/officers').then(r => setAnalytics(r.data?.data?.officers ?? [])).catch(() => {}),
      api.get('/api/admin/jurisdictions').then(r => setJurisdictions(r.data?.data?.jurisdictions ?? [])).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function toggleStatus(officer) {
    const newVal = officer.is_active ? 0 : 1;
    setToggling(officer.user_id);
    try {
      await api.put(`/api/admin/officers/${officer.user_id}/status`, { is_active: newVal });
      showToast(`Officer ${newVal ? 'activated' : 'deactivated'}`, 'success');
      load();
    } catch (ex) {
      showToast(ex.response?.data?.message ?? 'Failed', 'error');
    } finally {
      setToggling(null);
    }
  }

  const filtered = officers.filter(o => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return o.name?.toLowerCase().includes(q) || o.badge_number?.toLowerCase().includes(q) || o.email?.toLowerCase().includes(q);
  });

  function avatarUrl(name) {
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&size=32&length=2&bold=true`;
  }

  return (
    <div>
      <div className="ph">
        <h1>👮 Officers</h1>
        <p>Manage traffic enforcement officers</p>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <input className="si" style={{ flex: 1 }} placeholder="Search by name, badge, email…" value={search} onChange={e => setSearch(e.target.value)} />
          <button className="btn btn-primary" onClick={() => setShowAdd(true)}>+ Add Officer</button>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ color: 'var(--text2)', fontSize: 13, padding: 16 }}>Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="empty"><div className="ei">👮</div><p>No officers found</p></div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr><th></th><th>Name</th><th>Badge</th><th>Jurisdiction</th><th>Status</th><th>Joined</th><th></th></tr>
              </thead>
              <tbody>
                {filtered.map(o => {
                  const ana = analytics.find(a => a.user_id === o.user_id);
                  return (
                    <tr key={o.user_id} style={{ cursor: 'pointer' }} onClick={() => setDetailOfficer(o)}>
                      <td style={{ width: 36 }}>
                        <img src={avatarUrl(o.name)} alt={o.name} style={{ width: 32, height: 32, borderRadius: '50%' }} />
                      </td>
                      <td style={{ fontWeight: 600 }}>{o.name}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{o.badge_number ?? '—'}</td>
                      <td style={{ fontSize: 12 }}>
                        {jurisdictions.find(j => j.jurisdiction_id === o.jurisdiction_id)?.name ?? '—'}
                      </td>
                      <td>
                        <Badge status={o.is_active ? 'active' : 'inactive'} label={o.is_active ? 'Active' : 'Inactive'} />
                      </td>
                      <td className="tb">{fmtDate(o.created_at)}</td>
                      <td onClick={e => e.stopPropagation()}>
                        <button
                          className={`btn btn-sm ${o.is_active ? 'btn-dan' : 'btn-suc'}`}
                          disabled={toggling === o.user_id}
                          onClick={() => toggleStatus(o)}
                        >
                          {toggling === o.user_id ? '…' : o.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showAdd && (
        <AddOfficerModal
          jurisdictions={jurisdictions}
          onClose={() => setShowAdd(false)}
          onCreated={load}
        />
      )}
      {detailOfficer && (
        <OfficerDetailModal
          officer={detailOfficer}
          analytics={analytics}
          jurisdictions={jurisdictions}
          onClose={() => setDetailOfficer(null)}
          onUpdated={load}
        />
      )}
    </div>
  );
}
