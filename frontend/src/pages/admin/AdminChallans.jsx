import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import api from '../../services/api';
import Badge from '../../components/ui/Badge';
import { fmtMoney, fmtDate } from '../../utils/format';
import { useToast } from '../../components/ui/Toast';

const today = new Date();
today.setHours(0, 0, 0, 0);

function isOverdue(c) {
  return c.status === 'unpaid' && new Date(c.due_date) < today;
}

function DetailModal({ challan, onClose }) {
  if (!challan) return null;
  const rows = [
    ['Challan #',  `#${challan.challan_id}`],
    ['Vehicle',    challan.vehicle_number],
    ['Violation',  challan.violation_name],
    ['Severity',   challan.severity],
    ['Location',   challan.location],
    ['Officer',    `${challan.officer_name} (${challan.badge_number ?? '—'})`],
    ['Jurisdiction', challan.jurisdiction_name ?? '—'],
    ['Issued',     fmtDate(challan.challan_date)],
    ['Due',        fmtDate(challan.due_date)],
    ['Base Fine',  fmtMoney(challan.fine_amount)],
    ['Late Fee',   fmtMoney(challan.late_fee)],
    ['Total',      fmtMoney(challan.total_fine)],
    ['Status',     null],
    ['Notes',      challan.notes ?? '—'],
  ];
  return (
    <div className="modal-ov" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <span className="modal-title">📋 Challan #{challan.challan_id}</span>
          <button className="modal-cls" onClick={onClose}>✕</button>
        </div>
        <div className="modal-bd">
          {challan.anomaly_flags && (
            <div className="alert-b alert-w" style={{ marginBottom: 12 }}>
              ⚠️ Anomaly flag: <strong>{challan.anomaly_flags}</strong>
            </div>
          )}
          {challan.court_referred === 1 && (
            <div className="alert-b alert-d" style={{ marginBottom: 12 }}>
              🏛️ This challan has been referred to court
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {rows.map(([label, val]) => (
              <div key={label}>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>{label}</div>
                {label === 'Status' ? (
                  <Badge status={isOverdue(challan) ? 'unpaid' : challan.status} label={isOverdue(challan) ? 'OVERDUE' : undefined} />
                ) : (
                  <div style={{ fontSize: 13, color: 'var(--text1)', fontWeight: label === 'Total' ? 700 : 400 }}>{val}</div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export default function AdminChallans() {
  const showToast = useToast();
  const [challans,       setChallans]       = useState([]);
  const [jurisdictions,  setJurisdictions]  = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [search,         setSearch]         = useState('');
  const [statusFilter,   setStatusFilter]   = useState('all');
  const [jFilter,        setJFilter]        = useState('');
  const [selected,       setSelected]       = useState(null);
  const [markingPaid,    setMarkingPaid]    = useState(null);
  const searchRef = useRef(null);
  const [searchResults, setSearchResults]  = useState([]);
  const [showDrop,       setShowDrop]       = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (jFilter) params.set('jurisdiction_id', jFilter);
    api.get(`/api/admin/challans?${params}`)
      .then(r => setChallans(r.data?.data?.challans ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [statusFilter, jFilter]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    api.get('/api/admin/jurisdictions')
      .then(r => setJurisdictions(r.data?.data?.jurisdictions ?? []))
      .catch(() => {});
  }, []);

  // Debounced search
  useEffect(() => {
    if (search.trim().length < 2) { setSearchResults([]); setShowDrop(false); return; }
    const t = setTimeout(() => {
      api.get(`/api/search?q=${encodeURIComponent(search)}`)
        .then(r => {
          const v = (r.data?.data?.vehicles ?? []).map(x => ({ type: 'vehicle', label: x.vehicle_number, meta: x.vehicle_type }));
          const c = (r.data?.data?.challans  ?? []).map(x => ({ type: 'challan', label: `#${x.challan_id}`, meta: x.vehicle_number }));
          setSearchResults([...v, ...c].slice(0, 8));
          setShowDrop(true);
        })
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const filtered = useMemo(() => {
    if (!search.trim()) return challans;
    const q = search.toLowerCase();
    return challans.filter(c =>
      c.vehicle_number?.toLowerCase().includes(q) ||
      c.violation_name?.toLowerCase().includes(q) ||
      c.officer_name?.toLowerCase().includes(q) ||
      String(c.challan_id).includes(q)
    );
  }, [challans, search]);

  async function doMarkPaid(challan_id) {
    setMarkingPaid(challan_id);
    try {
      await api.put(`/api/admin/challans/${challan_id}/mark-paid`);
      showToast('Challan marked as paid', 'success');
      load();
    } catch (ex) {
      showToast(ex.response?.data?.message ?? 'Failed', 'error');
    } finally {
      setMarkingPaid(null);
    }
  }

  function exportCsv() {
    const headers = ['ID','Vehicle','Violation','Severity','Location','Officer','Jurisdiction','Date','Due','Base Fine','Late Fee','Total','Status','Anomaly','Court'];
    const rows = filtered.map(c => [
      c.challan_id, c.vehicle_number, c.violation_name, c.severity, c.location,
      c.officer_name, c.jurisdiction_name, fmtDate(c.challan_date), fmtDate(c.due_date),
      c.fine_amount, c.late_fee, c.total_fine, c.status, c.anomaly_flags ?? '', c.court_referred ? 'Yes' : '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'challans.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  const STATUS_OPTS = ['all','unpaid','paid','disputed','cancelled'];

  return (
    <div>
      <div className="ph">
        <h1>📋 Challans</h1>
        <p>All challans in the system — search, filter, manage</p>
      </div>

      {/* Filter bar */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Search with dropdown */}
          <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 180 }} ref={searchRef}>
            <input
              className="si"
              style={{ width: '100%' }}
              placeholder="Search by plate, violation, officer…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              onBlur={() => setTimeout(() => setShowDrop(false), 150)}
            />
            {showDrop && searchResults.length > 0 && (
              <div className="ac-drop">
                {searchResults.map((r, i) => (
                  <div key={i} className="ac-item" onMouseDown={() => { setSearch(r.label); setShowDrop(false); }}>
                    <span className="ac-id">{r.label}</span>
                    <span style={{ fontSize: 11, color: 'var(--text3)', marginLeft: 8 }}>{r.meta}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <select className="inp" style={{ flex: '0 0 auto', minWidth: 140 }} value={jFilter} onChange={e => setJFilter(e.target.value)}>
            <option value="">All Jurisdictions</option>
            {jurisdictions.map(j => <option key={j.jurisdiction_id} value={j.jurisdiction_id}>{j.name}</option>)}
          </select>

          <div style={{ display: 'flex', gap: 6 }}>
            {STATUS_OPTS.map(s => (
              <button key={s} className={`btn btn-sm ${statusFilter === s ? 'btn-primary' : 'btn-sec'}`} onClick={() => setStatusFilter(s)}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>

          <button className="btn btn-sec btn-sm" style={{ marginLeft: 'auto' }} onClick={exportCsv}>⬇ CSV</button>
        </div>
      </div>

      <div className="card">
        <div className="card-hd">
          <span className="card-title">Results ({filtered.length})</span>
        </div>
        {loading ? (
          <div style={{ color: 'var(--text2)', fontSize: 13, padding: 16 }}>Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="empty"><div className="ei">📭</div><p>No challans found</p></div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>#ID</th><th>Vehicle</th><th>Violation</th><th>Severity</th>
                  <th>Fine</th><th>Total</th><th>Status</th><th>Officer</th>
                  <th>Date</th><th>Flags</th><th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => (
                  <tr key={c.challan_id} style={{ cursor: 'pointer', background: isOverdue(c) ? 'rgba(239,68,68,0.04)' : undefined }}
                    onClick={() => setSelected(c)}>
                    <td className="tb">#{c.challan_id}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700 }}>{c.vehicle_number}</td>
                    <td style={{ fontSize: 12, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.violation_name}</td>
                    <td><Badge status={c.severity === 'critical' ? 'unpaid' : c.severity === 'major' ? 'warning' : 'neutral'} label={c.severity} /></td>
                    <td className="ty">{fmtMoney(c.fine_amount)}</td>
                    <td className="ty" style={{ fontWeight: 700 }}>{fmtMoney(c.total_fine)}</td>
                    <td><Badge status={isOverdue(c) ? 'unpaid' : c.status} label={isOverdue(c) ? 'OVERDUE' : undefined} /></td>
                    <td style={{ fontSize: 12 }}>{c.officer_name}</td>
                    <td className="tb">{fmtDate(c.challan_date)}</td>
                    <td style={{ textAlign: 'center' }}>
                      {c.anomaly_flags && <span title={c.anomaly_flags}>⚠️</span>}
                      {c.court_referred === 1 && <span title="Court referred" style={{ marginLeft: 2 }}>🏛️</span>}
                    </td>
                    <td onClick={e => e.stopPropagation()}>
                      {c.status === 'unpaid' && (
                        <button className="btn btn-suc btn-sm"
                          disabled={markingPaid === c.challan_id}
                          onClick={() => doMarkPaid(c.challan_id)}>
                          {markingPaid === c.challan_id ? '…' : 'Mark Paid'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && <DetailModal challan={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
