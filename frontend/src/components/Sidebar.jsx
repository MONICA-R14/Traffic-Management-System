import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from './ui/Toast';
import api from '../services/api';

const NAV = {
  admin: [
    {
      label: 'Command Center',
      items: [
        { path: '/admin/dashboard', icon: '📊', text: 'Dashboard' },
        { path: '/admin/challans',  icon: '📋', text: 'Challans' },
        { path: '/admin/vehicles',  icon: '🚗', text: 'Vehicles' },
        { path: '/admin/officers',  icon: '👮', text: 'Officers' },
      ],
    },
    {
      label: 'Operations',
      items: [
        { path: '/admin/disputes',         icon: '⚖️',  text: 'Disputes' },
        { path: '/admin/analytics',        icon: '📈', text: 'Analytics' },
        { path: '/admin/officer-activity', icon: '🔍', text: 'Officer Activity' },
        { path: '/admin/settings',         icon: '⚙️',  text: 'Settings' },
      ],
    },
  ],
  officer: [
    {
      label: 'Field Work',
      items: [
        { path: '/officer/dashboard',    icon: '🏠', text: 'Dashboard' },
        { path: '/officer/issue-challan',icon: '➕', text: 'Issue Challan' },
        { path: '/officer/challans',     icon: '📋', text: 'My Challans' },
        { path: '/officer/lookup',       icon: '🔍', text: 'Vehicle Lookup' },
        { path: '/officer/shifts',       icon: '🕐', text: 'Shifts' },
      ],
    },
  ],
  user: [
    {
      label: 'My Account',
      items: [
        { path: '/user/dashboard', icon: '🏠', text: 'Dashboard' },
        { path: '/user/vehicles',  icon: '🚗', text: 'My Vehicles' },
        { path: '/user/challans',  icon: '📋', text: 'My Challans' },
        { path: '/user/pay',       icon: '💳', text: 'Pay Fines' },
        { path: '/user/dispute',   icon: '⚖️',  text: 'Dispute Challan' },
        { path: '/user/payments',  icon: '🧾', text: 'Payment History' },
      ],
    },
  ],
};

const ROLE_BADGE = {
  admin:   'rb-admin',
  officer: 'rb-officer',
  user:    'rb-user',
};

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate  = useNavigate();
  const showToast = useToast();
  const sections  = NAV[user?.role] ?? [];

  async function handleLogout() {
    if (user?.role === 'officer') {
      try {
        await api.put('/api/officer/shifts/end');
        showToast('Shift ended automatically', 'success');
      } catch {
        // no active shift or network error — proceed with logout regardless
      }
    }
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="sidebar">
      <div className="sb-head">
        <h2>🚦 TrafficOS</h2>
      </div>

      <div className="sb-user">
        <div className="u-name">{user?.name ?? 'User'}</div>
        <div className="u-role" style={{ marginTop: 4 }}>
          <span className={`rb ${ROLE_BADGE[user?.role] ?? 'bc'}`}>
            {user?.role ?? 'guest'}
          </span>
        </div>
      </div>

      <nav className="sb-nav">
        {sections.map(sec => (
          <div key={sec.label}>
            <div className="nav-lbl">{sec.label}</div>
            {sec.items.map(item => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              >
                <span style={{ fontSize: 15 }}>{item.icon}</span>
                <span>{item.text}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="sb-foot">
        <button
          className="btn btn-sec btn-sm"
          style={{ width: '100%', justifyContent: 'center' }}
          onClick={handleLogout}
        >
          🚪 Sign Out
        </button>
      </div>
    </div>
  );
}
