import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

function timeAgo(dateStr) {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 60)    return 'just now';
  if (diff < 3600)  return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
  return `${Math.floor(diff / 86400)} days ago`;
}

const TYPE_COLOR = {
  payment:  '#10b981',
  dispute:  '#ef4444',
  reminder: '#f59e0b',
  info:     '#3b82f6',
  system:   '#8b5cf6',
};

export default function NotificationBell() {
  const { user } = useAuth();
  const navigate  = useNavigate();
  const role = user?.role;

  const [open,           setOpen]           = useState(false);
  const [notifs,         setNotifs]         = useState([]);
  const [pendingCount,   setPendingCount]   = useState(0);
  const [shiftActive,    setShiftActive]    = useState(null); // null=loading, true/false
  const [markingRead,    setMarkingRead]    = useState(false);

  const dropRef  = useRef(null);
  const timerRef = useRef(null);

  const unreadBadge = role === 'user'
    ? notifs.filter(n => !n.is_read).length
    : role === 'admin'
      ? pendingCount
      : 0;

  const fetchData = useCallback(async () => {
    try {
      if (role === 'user') {
        const res = await api.get('/api/user/notifications');
        setNotifs(res.data?.data?.notifications ?? []);
      } else if (role === 'admin') {
        const res = await api.get('/api/admin/disputes');
        setPendingCount((res.data?.data?.disputes ?? []).length);
      } else if (role === 'officer') {
        const res = await api.get('/api/officer/shift/active');
        setShiftActive(res.data?.data?.shift != null);
      }
    } catch { /* silent — badge simply won't update */ }
  }, [role]);

  // Initial load + 60-second polling
  useEffect(() => {
    fetchData();
    timerRef.current = setInterval(fetchData, 60000);
    return () => clearInterval(timerRef.current);
  }, [fetchData]);

  // Close dropdown on outside click
  useEffect(() => {
    function handler(e) {
      if (dropRef.current && !dropRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  async function markAllRead() {
    setMarkingRead(true);
    try {
      await api.put('/api/user/notifications/read-all');
    } catch { /* silent — still update local state */ }
    setNotifs(prev => prev.map(n => ({ ...n, is_read: true })));
    setMarkingRead(false);
  }

  const hasUnread = notifs.some(n => !n.is_read);

  return (
    <div ref={dropRef} style={{ position: 'relative' }}>
      {/* Bell button */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          background: 'none', border: 'none', cursor: 'pointer',
          position: 'relative', padding: '4px 6px',
          color: open ? 'var(--text)' : 'var(--text2)',
          fontSize: 18, lineHeight: 1, borderRadius: 8,
          transition: 'color .15s, background .15s',
        }}
        title="Notifications"
      >
        🔔
        {/* Red badge — user unread / admin pending disputes */}
        {unreadBadge > 0 && (
          <span style={{
            position: 'absolute', top: -1, right: -2,
            background: 'var(--red)', color: '#fff',
            borderRadius: '50%', width: 17, height: 17,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 9, fontWeight: 700, border: '2px solid var(--bg2)',
            lineHeight: 1,
          }}>
            {unreadBadge > 9 ? '9+' : unreadBadge}
          </span>
        )}
        {/* Officer shift status dot */}
        {role === 'officer' && shiftActive !== null && (
          <span style={{
            position: 'absolute', top: 2, right: 2,
            width: 8, height: 8, borderRadius: '50%',
            background: shiftActive ? 'var(--green)' : 'var(--text3)',
            border: '1.5px solid var(--bg2)',
          }} />
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 10px)', right: 0,
          zIndex: 300, width: 320,
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,.55)',
          overflow: 'hidden',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '11px 14px', borderBottom: '1px solid var(--border)',
          }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>
              {role === 'officer' ? 'Shift Status' : 'Notifications'}
            </span>
            {role === 'user' && hasUnread && (
              <button
                onClick={markAllRead}
                disabled={markingRead}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--accent2)', fontSize: 11, padding: 0, opacity: markingRead ? 0.5 : 1,
                }}
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Body */}
          <div style={{ maxHeight: 320, overflowY: 'auto' }}>

            {/* ── Officer: shift status ─────────────────── */}
            {role === 'officer' && (
              <div style={{ padding: '20px 14px', textAlign: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                  <span style={{
                    width: 12, height: 12, borderRadius: '50%', display: 'inline-block',
                    background: shiftActive ? 'var(--green)' : 'var(--text3)',
                    boxShadow: shiftActive ? '0 0 8px var(--green)' : 'none',
                  }} />
                  <span style={{
                    fontWeight: 600, fontSize: 14,
                    color: shiftActive ? 'var(--green)' : 'var(--text2)',
                  }}>
                    {shiftActive === null ? 'Checking…' : shiftActive ? 'Shift Active' : 'No Active Shift'}
                  </span>
                </div>
                <p style={{ fontSize: 11, color: 'var(--text3)', marginTop: 8 }}>
                  {shiftActive ? 'You are currently on duty.' : 'Start a shift from the Dashboard.'}
                </p>
              </div>
            )}

            {/* ── Admin: pending dispute count ──────────── */}
            {role === 'admin' && (
              pendingCount > 0 ? (
                <div
                  style={{
                    padding: '12px 14px', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 10,
                    borderBottom: '1px solid rgba(255,255,255,.05)',
                    transition: 'background .15s',
                  }}
                  onClick={() => { navigate('/admin/disputes'); setOpen(false); }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,.08)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <div style={{
                    width: 32, height: 32, borderRadius: 8, flexShrink: 0,
                    background: 'rgba(239,68,68,.15)', border: '1px solid rgba(239,68,68,.25)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14,
                  }}>⚖️</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, color: 'var(--text1)', fontWeight: 500 }}>
                      {pendingCount} dispute{pendingCount !== 1 ? 's' : ''} awaiting review
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--accent2)', marginTop: 2 }}>
                      Click to review →
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ padding: '24px 14px', textAlign: 'center', color: 'var(--text3)', fontSize: 12 }}>
                  ✓ No pending disputes
                </div>
              )
            )}

            {/* ── User: notification list ───────────────── */}
            {role === 'user' && (
              notifs.length === 0 ? (
                <div style={{ padding: '28px 14px', textAlign: 'center', color: 'var(--text3)', fontSize: 12 }}>
                  <div style={{ fontSize: 28, marginBottom: 8 }}>🔕</div>
                  No notifications yet
                </div>
              ) : (
                notifs.map(n => (
                  <div
                    key={n.notif_id}
                    style={{
                      padding: '10px 14px',
                      display: 'flex', gap: 10, alignItems: 'flex-start',
                      borderBottom: '1px solid rgba(255,255,255,.05)',
                      background: n.is_read ? 'transparent' : 'rgba(59,130,246,.05)',
                    }}
                  >
                    {/* Colored left bar */}
                    <div style={{
                      width: 3, borderRadius: 2, alignSelf: 'stretch',
                      background: TYPE_COLOR[n.type] ?? '#3b82f6',
                      flexShrink: 0, minHeight: 34,
                    }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: 12,
                        color: n.is_read ? 'var(--text2)' : 'var(--text)',
                        lineHeight: 1.45,
                        wordBreak: 'break-word',
                      }}>
                        {n.message}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 3 }}>
                        {timeAgo(n.created_at)}
                      </div>
                    </div>
                    {/* Unread dot */}
                    {!n.is_read && (
                      <div style={{
                        width: 6, height: 6, borderRadius: '50%',
                        background: 'var(--accent)', flexShrink: 0, marginTop: 5,
                      }} />
                    )}
                  </div>
                ))
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
