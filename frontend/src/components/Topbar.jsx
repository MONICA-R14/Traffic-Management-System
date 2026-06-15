import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import NotificationBell from './NotificationBell';

// ── helpers ────────────────────────────────────────────────────────────────

function buildSections(results) {
  const CATS = [
    { key: 'vehicles',  label: 'Vehicles',  cat: 'vehicle'  },
    { key: 'challans',  label: 'Challans',  cat: 'challan'  },
    { key: 'officers',  label: 'Officers',  cat: 'officer'  },
    { key: 'users',     label: 'Users',     cat: 'user'     },
  ];
  const sections = [];
  for (const { key, label, cat } of CATS) {
    const items = results?.[key] ?? [];
    if (!items.length) continue;
    sections.push({ label, cat, items });
  }
  return sections;
}

function flattenSections(sections) {
  const flat = [];
  for (const sec of sections) {
    for (const item of sec.items) {
      flat.push({ ...item, _cat: sec.cat });
    }
  }
  return flat;
}

// ── result item renderers ───────────────────────────────────────────────────

function VehicleItem({ item, active, onSelect }) {
  return (
    <div
      className={`ac-item ${active ? 'ac-active' : ''}`}
      onMouseDown={() => onSelect(item)}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <span className="ac-id" style={{ fontFamily: 'monospace' }}>{item.vehicle_number}</span>
        <span style={{ color: 'var(--text3)', fontSize: 11, marginLeft: 8, textTransform: 'capitalize' }}>
          {item.vehicle_type}
        </span>
        {item.jurisdiction_name && (
          <span style={{ color: 'var(--text3)', fontSize: 11, marginLeft: 6 }}>· {item.jurisdiction_name}</span>
        )}
      </div>
      {item.has_pending_challans && (
        <span className="ac-badge ac-stolen">unpaid</span>
      )}
      {item.status === 'stolen' && (
        <span className="ac-badge ac-stolen" style={{ marginLeft: 4 }}>🚨</span>
      )}
    </div>
  );
}

function ChallanItem({ item, active, onSelect }) {
  const statusCls = item.status === 'paid' ? 'ac-ok' : 'ac-stolen';
  return (
    <div
      className={`ac-item ${active ? 'ac-active' : ''}`}
      onMouseDown={() => onSelect(item)}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <span className="ac-id">#{item.challan_id}</span>
        <span style={{ color: 'var(--text2)', fontSize: 11, marginLeft: 8, fontFamily: 'monospace' }}>
          {item.vehicle_number}
        </span>
        <span style={{ color: 'var(--text3)', fontSize: 11, marginLeft: 6 }}>
          · {item.violation_type}
        </span>
      </div>
      <span className={`ac-badge ${statusCls}`}>{item.status}</span>
    </div>
  );
}

function OfficerItem({ item, active, onSelect }) {
  return (
    <div
      className={`ac-item ${active ? 'ac-active' : ''}`}
      onMouseDown={() => onSelect(item)}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <span className="ac-id">{item.name}</span>
        <span style={{ color: 'var(--text3)', fontSize: 11, marginLeft: 8, fontFamily: 'monospace' }}>
          {item.badge_number}
        </span>
        {item.jurisdiction_name && (
          <span style={{ color: 'var(--text3)', fontSize: 11, marginLeft: 6 }}>· {item.jurisdiction_name}</span>
        )}
      </div>
      <span className={`ac-badge ${item.status ? 'ac-ok' : 'ac-stolen'}`}>
        {item.status ? 'active' : 'inactive'}
      </span>
    </div>
  );
}

function UserItem({ item, active, onSelect }) {
  return (
    <div
      className={`ac-item ${active ? 'ac-active' : ''}`}
      onMouseDown={() => onSelect(item)}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <span className="ac-id">{item.name}</span>
        {item.license_number && (
          <span style={{ color: 'var(--text3)', fontSize: 11, marginLeft: 8, fontFamily: 'monospace' }}>
            {item.license_number}
          </span>
        )}
      </div>
      <span style={{ fontSize: 10, color: 'var(--text3)' }}>{item.matched_field}</span>
    </div>
  );
}

const ITEM_RENDERERS = {
  vehicle: VehicleItem,
  challan: ChallanItem,
  officer: OfficerItem,
  user:    UserItem,
};

// ── main component ─────────────────────────────────────────────────────────

export default function Topbar() {
  const { user } = useAuth();
  const navigate  = useNavigate();
  const role = user?.role;

  const [q,         setQ]         = useState('');
  const [results,   setResults]   = useState(null);  // null = closed
  const [loading,   setLoading]   = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);

  const debounceRef = useRef(null);
  const wrapRef     = useRef(null);
  const inputRef    = useRef(null);

  // Flatten for keyboard nav
  const sections  = results ? buildSections(results) : [];
  const flatItems = flattenSections(sections);
  const hasResults = flatItems.length > 0;

  // Debounced search
  function handleInput(val) {
    setQ(val);
    clearTimeout(debounceRef.current);
    if (val.trim().length < 2) { setResults(null); setActiveIdx(-1); return; }
    debounceRef.current = setTimeout(() => doSearch(val.trim()), 300);
  }

  const doSearch = useCallback(async (query) => {
    setLoading(true);
    try {
      const res = await api.get(`/api/search?q=${encodeURIComponent(query)}`);
      setResults(res.data.data);
      setActiveIdx(-1);
    } catch {
      setResults(null);
    } finally {
      setLoading(false);
    }
  }, []);

  function close() {
    setResults(null);
    setQ('');
    setActiveIdx(-1);
  }

  function navigateTo(item) {
    close();
    const cat = item._cat;
    if (cat === 'vehicle') {
      if (role === 'officer') navigate('/officer/lookup');
      else if (role === 'admin') navigate('/admin/vehicles');
      else navigate('/user/challans');
    } else if (cat === 'challan') {
      if (role === 'admin') navigate('/admin/challans');
      else if (role === 'officer') navigate('/officer/challans');
      else navigate('/user/challans');
    } else if (cat === 'officer') {
      navigate('/admin/officers');
    } else if (cat === 'user') {
      navigate('/admin/vehicles');
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (!results || !hasResults) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx(i => Math.min(i + 1, flatItems.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      navigateTo(flatItems[activeIdx]);
    }
  }

  // Click outside → close search dropdown
  useEffect(() => {
    function handler(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setResults(null);
        setActiveIdx(-1);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Cleanup debounce timer on unmount
  useEffect(() => () => clearTimeout(debounceRef.current), []);

  // Running flat index counter for rendering
  let runningIdx = 0;

  return (
    <div className="topbar">
      {/* ── Global search ── */}
      <div ref={wrapRef} className="ac-wrap" style={{ flex: 1, maxWidth: 460 }}>
        {/* Input with search/spinner icon */}
        <div style={{ position: 'relative' }}>
          <span style={{
            position: 'absolute', left: 10, top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--text3)', fontSize: 13, pointerEvents: 'none',
            animation: loading ? 'plSpin 0.7s linear infinite' : 'none',
          }}>
            {loading ? '⏳' : '🔍'}
          </span>
          <input
            ref={inputRef}
            className="si"
            style={{ width: '100%', paddingLeft: 30, paddingRight: 10 }}
            placeholder="Search vehicles, challans, officers…"
            value={q}
            onChange={e => handleInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => { if (q.trim().length >= 2 && results) setResults(results); }}
            autoComplete="off"
          />
        </div>

        {/* Dropdown */}
        {results !== null && (
          <div
            className="ac-drop"
            style={{ display: 'block', maxHeight: 380, overflowY: 'auto' }}
          >
            {!hasResults ? (
              <div className="ac-none">No results for &ldquo;{q}&rdquo;</div>
            ) : (
              sections.map(sec => {
                const ItemComp = ITEM_RENDERERS[sec.cat];
                return (
                  <div key={sec.cat}>
                    {/* Category header */}
                    <div style={{
                      padding: '6px 14px 4px',
                      fontSize: 10, fontWeight: 700,
                      color: 'var(--text3)',
                      textTransform: 'uppercase',
                      letterSpacing: '.08em',
                      borderBottom: '1px solid rgba(255,255,255,.05)',
                      background: 'rgba(0,0,0,.15)',
                    }}>
                      {sec.label}
                    </div>
                    {sec.items.map(item => {
                      const idx = runningIdx++;
                      return (
                        <ItemComp
                          key={`${sec.cat}-${item.vehicle_number ?? item.challan_id ?? item.user_id}`}
                          item={{ ...item, _cat: sec.cat }}
                          active={idx === activeIdx}
                          onSelect={navigateTo}
                        />
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* ── Notification bell (right-aligned) ── */}
      <div style={{ marginLeft: 'auto', flexShrink: 0 }}>
        <NotificationBell />
      </div>

      <style>{`@keyframes plSpin { to { transform: translateY(-50%) rotate(360deg); } }`}</style>
    </div>
  );
}
