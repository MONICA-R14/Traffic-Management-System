import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import api from '../services/api';

function validate(fields) {
  const errs = {};
  if (!fields.name.trim())
    errs.name = 'Full name is required';

  if (!fields.email.trim())
    errs.email = 'Email is required';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email))
    errs.email = 'Enter a valid email address';

  if (!fields.phone.trim())
    errs.phone = 'Phone number is required';
  else if (!/^\d{10}$/.test(fields.phone.trim()))
    errs.phone = 'Phone must be exactly 10 digits';

  if (!fields.license_number.trim())
    errs.license_number = 'License number is required';

  if (!fields.password)
    errs.password = 'Password is required';
  else if (fields.password.length < 8)
    errs.password = 'Password must be at least 8 characters';

  if (!fields.confirm)
    errs.confirm = 'Please confirm your password';
  else if (fields.confirm !== fields.password)
    errs.confirm = 'Passwords do not match';

  return errs;
}

export default function Register() {
  const [fields, setFields] = useState({
    name: '', email: '', phone: '', license_number: '', password: '', confirm: '',
  });
  const [touched, setTouched] = useState({});
  const [showPass, setShowPass]   = useState(false);
  const [showConf, setShowConf]   = useState(false);
  const [loading, setLoading]     = useState(false);
  const [serverError, setServerError] = useState('');

  const { login } = useAuth();
  const navigate   = useNavigate();
  const showToast  = useToast();

  const errs = validate(fields);

  function setField(key, value) {
    setFields(prev => ({
      ...prev,
      [key]: key === 'license_number' ? value.toUpperCase() : value,
    }));
  }

  function blur(key) {
    setTouched(prev => ({ ...prev, [key]: true }));
  }

  function hasErr(key) {
    return touched[key] && errs[key];
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');

    // touch all fields to reveal any hidden errors
    const allTouched = Object.keys(fields).reduce((acc, k) => ({ ...acc, [k]: true }), {});
    setTouched(allTouched);

    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      const res = await api.post('/auth/register', {
        name:           fields.name.trim(),
        email:          fields.email.trim(),
        password:       fields.password,
        phone:          fields.phone.trim(),
        license_number: fields.license_number.trim(),
      });
      const { token } = res.data.data;
      login(token);
      const decoded = jwtDecode(token);
      showToast(`Welcome, ${decoded.name}! Account created.`, 'success');
      navigate('/user/dashboard', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message ?? 'Registration failed. Please try again.';
      setServerError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div id="login-screen">
      <div className="login-box">
        <div className="login-logo">
          <h1>🚦 TrafficOS</h1>
          <p>Create your citizen account</p>
        </div>

        {serverError && (
          <div className="alert-d alert-b" style={{ marginBottom: 14 }}>
            ⚠️ {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>

          {/* Full Name */}
          <div className="fg">
            <label>Full Name <span style={{ color: 'var(--red)' }}>*</span></label>
            <input
              type="text"
              className={hasErr('name') ? 'inp-err' : ''}
              value={fields.name}
              onChange={e => setField('name', e.target.value)}
              onBlur={() => blur('name')}
              placeholder="Your full name"
              autoComplete="name"
              disabled={loading}
            />
            {hasErr('name') && <div className="field-err">{errs.name}</div>}
          </div>

          {/* Email */}
          <div className="fg">
            <label>Email Address <span style={{ color: 'var(--red)' }}>*</span></label>
            <input
              type="email"
              className={hasErr('email') ? 'inp-err' : ''}
              value={fields.email}
              onChange={e => setField('email', e.target.value)}
              onBlur={() => blur('email')}
              placeholder="you@example.com"
              autoComplete="email"
              disabled={loading}
            />
            {hasErr('email') && <div className="field-err">{errs.email}</div>}
          </div>

          {/* Phone */}
          <div className="fg">
            <label>Phone Number <span style={{ color: 'var(--red)' }}>*</span></label>
            <input
              type="tel"
              className={hasErr('phone') ? 'inp-err' : ''}
              value={fields.phone}
              onChange={e => setField('phone', e.target.value.replace(/\D/g, ''))}
              onBlur={() => blur('phone')}
              placeholder="10-digit mobile number"
              maxLength={10}
              autoComplete="tel"
              disabled={loading}
            />
            {hasErr('phone') && <div className="field-err">{errs.phone}</div>}
          </div>

          {/* License Number */}
          <div className="fg">
            <label>Driving License Number <span style={{ color: 'var(--red)' }}>*</span></label>
            <input
              type="text"
              className={hasErr('license_number') ? 'inp-err' : ''}
              value={fields.license_number}
              onChange={e => setField('license_number', e.target.value)}
              onBlur={() => blur('license_number')}
              placeholder="e.g. TN0120230001234"
              autoComplete="off"
              disabled={loading}
              style={{ fontFamily: 'monospace', letterSpacing: '.04em' }}
            />
            {hasErr('license_number') && <div className="field-err">{errs.license_number}</div>}
          </div>

          {/* Password */}
          <div className="fg">
            <label>Password <span style={{ color: 'var(--red)' }}>*</span></label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPass ? 'text' : 'password'}
                className={hasErr('password') ? 'inp-err' : ''}
                value={fields.password}
                onChange={e => setField('password', e.target.value)}
                onBlur={() => blur('password')}
                placeholder="Minimum 8 characters"
                autoComplete="new-password"
                disabled={loading}
                style={{ paddingRight: 40, width: '100%', boxSizing: 'border-box' }}
              />
              <button
                type="button"
                onClick={() => setShowPass(p => !p)}
                style={{
                  position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 16, color: 'var(--text3)', padding: 0,
                }}
                tabIndex={-1}
              >
                {showPass ? '🙈' : '👁'}
              </button>
            </div>
            {hasErr('password') && <div className="field-err">{errs.password}</div>}
          </div>

          {/* Confirm Password */}
          <div className="fg">
            <label>Confirm Password <span style={{ color: 'var(--red)' }}>*</span></label>
            <div style={{ position: 'relative' }}>
              <input
                type={showConf ? 'text' : 'password'}
                className={hasErr('confirm') ? 'inp-err' : ''}
                value={fields.confirm}
                onChange={e => setField('confirm', e.target.value)}
                onBlur={() => blur('confirm')}
                placeholder="Repeat your password"
                autoComplete="new-password"
                disabled={loading}
                style={{ paddingRight: 40, width: '100%', boxSizing: 'border-box' }}
              />
              <button
                type="button"
                onClick={() => setShowConf(p => !p)}
                style={{
                  position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 16, color: 'var(--text3)', padding: 0,
                }}
                tabIndex={-1}
              >
                {showConf ? '🙈' : '👁'}
              </button>
            </div>
            {hasErr('confirm') && <div className="field-err">{errs.confirm}</div>}
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', padding: '11px 18px', marginTop: 4 }}
            disabled={loading}
          >
            {loading ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 20 }}>
          <Link to="/login" style={{ fontSize: 12, color: 'var(--accent2)', opacity: 0.85 }}>
            Already have an account? Sign in →
          </Link>
        </div>
      </div>
    </div>
  );
}
