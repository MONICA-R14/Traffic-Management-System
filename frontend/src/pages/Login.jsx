import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import api from '../services/api';

const ROLE_REDIRECT = {
  admin:   '/admin/dashboard',
  officer: '/officer/dashboard',
  user:    '/user/dashboard',
};

const QUICK_LOGINS = [
  { label: 'Admin',        badgeCls: 'rb-admin',   email: 'admin@traffic.gov',    password: 'admin123'  },
  { label: 'Officer Kumar',badgeCls: 'rb-officer',  email: 'officer1@traffic.gov', password: 'officer123'},
  { label: 'Test User',    badgeCls: 'rb-user',     email: 'testuser@gmail.com',   password: 'test123'   },
];

export default function Login() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword]     = useState('');
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');

  const { login } = useAuth();
  const navigate   = useNavigate();
  const showToast  = useToast();

  async function doLogin(email, pass) {
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { identifier: email, password: pass });
      const { token } = res.data.data;
      login(token);
      const decoded = jwtDecode(token);
      showToast(`Welcome, ${decoded.name}!`, 'success');
      navigate(ROLE_REDIRECT[decoded.role] ?? '/login', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message ?? 'Login failed. Check your credentials.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    doLogin(identifier.trim(), password);
  }

  return (
    <div id="login-screen">
      <div className="login-box">
        <div className="login-logo">
          <h1>🚦 TrafficOS</h1>
          <p>Traffic Management System v2.0</p>
        </div>

        {error && (
          <div className="alert-d alert-b" style={{ marginBottom: 14 }}>
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="fg">
            <label>Email Address</label>
            <input
              type="text"
              value={identifier}
              onChange={e => setIdentifier(e.target.value)}
              placeholder="Enter your email"
              autoComplete="username"
              disabled={loading}
            />
          </div>

          <div className="fg">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              disabled={loading}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', padding: '11px 18px' }}
            disabled={loading}
          >
            {loading ? 'Signing in…' : 'Sign In to TrafficOS'}
          </button>
        </form>

        <div className="quick-logins">
          <p>Quick Login</p>
          <div className="quick-btns">
            {QUICK_LOGINS.map(q => (
              <button
                key={q.email}
                type="button"
                className="qbtn"
                onClick={() => doLogin(q.email, q.password)}
                disabled={loading}
              >
                <span className={`rb ${q.badgeCls}`}>{q.label}</span>
                <span style={{ color: 'var(--text3)' }}>{q.email} / {q.password}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '18px 0 10px' }}>
          <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          <span style={{ fontSize: 11, color: 'var(--text3)' }}>or</span>
          <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
        </div>

        <Link to="/register" style={{ display: 'block', textDecoration: 'none' }}>
          <button
            type="button"
            className="btn btn-out"
            style={{ width: '100%', justifyContent: 'center', padding: '10px 18px' }}
          >
            🆕 New citizen? Create account →
          </button>
        </Link>

        <div style={{ textAlign: 'center', marginTop: 14 }}>
          <Link
            to="/lookup"
            style={{ fontSize: 12, color: 'var(--accent2)', opacity: 0.85 }}
          >
            🔍 Check vehicle fines without logging in
          </Link>
        </div>
      </div>
    </div>
  );
}
