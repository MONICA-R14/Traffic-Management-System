import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { fmtMoney } from '../utils/format';
import { useToast } from '../components/ui/Toast';

function Spinner() {
  return (
    <span style={{
      width: 16,
      height: 16,
      border: '2px solid rgba(255,255,255,0.3)',
      borderTopColor: '#fff',
      borderRadius: '50%',
      display: 'inline-block',
      animation: 'plSpin 0.7s linear infinite',
    }} />
  );
}

function ResultCard({ result }) {
  const navigate = useNavigate();

  if (!result.found) {
    return (
      <div className="alert-b alert-w" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6, padding: '18px 20px', marginBottom: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>⚠️ Vehicle not found in system</div>
        <div style={{ fontSize: 13, opacity: 0.85 }}>
          This vehicle has no record in the traffic system.
        </div>
      </div>
    );
  }

  if (result.pending_count === 0) {
    return (
      <div className="alert-b alert-s" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8, padding: '18px 20px', marginBottom: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>✓ No pending fines</div>
        <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 20, color: 'var(--text)', letterSpacing: '0.06em' }}>
          {result.vehicle_number}
        </div>
        <div style={{ fontSize: 13, opacity: 0.85 }}>
          All challans cleared or no challans on record.
        </div>
      </div>
    );
  }

  return (
    <div className="alert-b alert-d" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10, padding: '18px 20px', marginBottom: 0 }}>
      <div style={{ fontWeight: 700, fontSize: 15 }}>⚠️ Pending Fines Detected</div>
      <div style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: 22, color: '#fca5a5', letterSpacing: '0.06em' }}>
        {result.vehicle_number}
      </div>
      <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: 13 }}>
        <span>
          {result.pending_count} pending challan{result.pending_count !== 1 ? 's' : ''}
        </span>
        <span style={{ fontWeight: 700, fontSize: 15 }}>
          Total due: {fmtMoney(result.total_due)}
        </span>
      </div>
      <button
        className="btn btn-primary"
        style={{ justifyContent: 'center', marginTop: 4 }}
        onClick={() => navigate('/login')}
      >
        Login to pay or dispute →
      </button>
      <div style={{ fontSize: 11, color: '#fca5a5', opacity: 0.7 }}>
        Late fees may apply. Login to view full details.
      </div>
    </div>
  );
}

export default function PublicLookup() {
  const [plate,   setPlate]   = useState('');
  const [phase,   setPhase]   = useState('idle'); // idle | loading | done
  const [result,  setResult]  = useState(null);
  const showToast = useToast();
  const inputRef  = useRef(null);

  async function search() {
    const q = plate.trim().toUpperCase();
    if (!q) {
      inputRef.current?.focus();
      return;
    }
    setPhase('loading');
    setResult(null);
    try {
      const res = await api.get(`/api/public/search?v=${encodeURIComponent(q)}`);
      setResult(res.data.data);
      setPhase('done');
    } catch {
      setPhase('idle');
      showToast('Lookup failed. Please try again.', 'error');
    }
  }

  function handleKey(e) {
    if (e.key === 'Enter') search();
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'radial-gradient(ellipse at top, #0f2448 0%, var(--bg) 70%)',
      padding: '24px 16px',
    }}>
      <style>{`@keyframes plSpin { to { transform: rotate(360deg); } }`}</style>

      <div style={{
        background: 'var(--glass)',
        backdropFilter: 'blur(20px)',
        border: '1px solid var(--border)',
        borderRadius: 20,
        padding: 40,
        width: '100%',
        maxWidth: 480,
      }}>
        {/* Header */}
        <div className="login-logo" style={{ marginBottom: 24 }}>
          <h1>🚦 TrafficOS</h1>
          <p style={{ marginBottom: 10 }}>Traffic Management System v2.0</p>
          <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 8 }}>
            Public Vehicle Fine Check
          </div>
          <span style={{
            display: 'inline-block',
            padding: '3px 12px',
            borderRadius: 20,
            fontSize: 11,
            fontWeight: 700,
            background: 'rgba(16,185,129,0.15)',
            color: '#6ee7b7',
            border: '1px solid rgba(16,185,129,0.25)',
          }}>
            ✓ No login required
          </span>
        </div>

        {/* Search */}
        <div className="fg" style={{ marginBottom: 10 }}>
          <label>Vehicle Number</label>
          <input
            ref={inputRef}
            type="text"
            value={plate}
            onChange={e => setPlate(e.target.value.toUpperCase())}
            onKeyDown={handleKey}
            placeholder="Enter vehicle number e.g. TN10AB1234"
            disabled={phase === 'loading'}
            autoFocus
            style={{ fontFamily: 'monospace', fontSize: 16, letterSpacing: '0.06em' }}
          />
        </div>

        <button
          className="btn btn-primary"
          style={{ width: '100%', justifyContent: 'center', padding: '12px 18px', fontSize: 14, marginBottom: 20 }}
          onClick={search}
          disabled={phase === 'loading'}
        >
          {phase === 'loading'
            ? <><Spinner /> Checking…</>
            : '🔍 Check Fines'
          }
        </button>

        {/* Result */}
        {phase === 'done' && result && (
          <>
            <ResultCard result={result} />
            <p style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center', marginTop: 14, lineHeight: 1.6 }}>
              Only pending count and total amount shown publicly. Full details require login. — per Traffic Management System privacy policy
            </p>
          </>
        )}

        {/* Footer */}
        <div style={{
          textAlign: 'center',
          marginTop: 28,
          paddingTop: 20,
          borderTop: '1px solid var(--border)',
        }}>
          <Link
            to="/login"
            style={{ color: 'var(--accent2)', fontSize: 13, fontWeight: 500 }}
          >
            Login to full dashboard →
          </Link>
          <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 8 }}>
            © 2026 TrafficOS — Traffic Management System
          </div>
        </div>
      </div>
    </div>
  );
}
