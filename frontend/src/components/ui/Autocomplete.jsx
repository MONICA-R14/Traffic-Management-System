import React, { useState, useRef, useEffect } from 'react';

// items: [{ id, label, meta?, badges?: [{ cls, text }] }]
export default function Autocomplete({
  items = [],
  onSelect,
  placeholder = 'Search...',
  value = '',
  onChange,
  emptyText = 'No results found',
  minChars = 1,
}) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const wrapRef = useRef(null);

  const filtered = value.trim().length >= minChars
    ? items.filter(item =>
        String(item.id).toUpperCase().includes(value.trim().toUpperCase()) ||
        String(item.label ?? '').toLowerCase().includes(value.trim().toLowerCase())
      ).slice(0, 8)
    : [];

  useEffect(() => {
    setOpen(value.trim().length >= minChars);
    setActiveIdx(-1);
  }, [value, minChars]);

  useEffect(() => {
    function onClickOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  function handleKeyDown(e) {
    if (!open) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx(i => Math.min(i + 1, filtered.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && activeIdx >= 0) { e.preventDefault(); handleSelect(filtered[activeIdx]); }
    else if (e.key === 'Escape') setOpen(false);
  }

  function handleSelect(item) {
    onSelect?.(item);
    setOpen(false);
  }

  return (
    <div className="ac-wrap" ref={wrapRef} style={{ width: '100%' }}>
      <input
        className="si"
        style={{ width: '100%' }}
        value={value}
        onChange={e => onChange?.(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => value.trim().length >= minChars && setOpen(true)}
        placeholder={placeholder}
      />
      {open && (
        <div className="ac-drop">
          {filtered.length === 0
            ? <div className="ac-none">{emptyText}</div>
            : filtered.map((item, idx) => (
                <div
                  key={item.id}
                  className={`ac-item ${idx === activeIdx ? 'ac-active' : ''}`}
                  onMouseDown={() => handleSelect(item)}
                >
                  <div>
                    <span className="ac-id">{item.id}</span>
                    {item.label && (
                      <span style={{ color: 'var(--text2)', fontSize: 11, marginLeft: 8 }}>
                        {item.label}
                      </span>
                    )}
                    {item.meta && (
                      <span style={{ color: 'var(--text3)', fontSize: 11, marginLeft: 6 }}>
                        {item.meta}
                      </span>
                    )}
                  </div>
                  {item.badges && (
                    <div style={{ display: 'flex', gap: 5 }}>
                      {item.badges.map((b, i) => (
                        <span key={i} className={`ac-badge ${b.cls}`}>{b.text}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))
          }
        </div>
      )}
    </div>
  );
}
