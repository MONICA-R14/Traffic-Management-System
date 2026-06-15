import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import StatCard from '../../components/ui/StatCard';
import Badge from '../../components/ui/Badge';
import { fmtMoney, fmtDate } from '../../utils/format';

const today = new Date();
today.setHours(0, 0, 0, 0);

function isOverdue(challan) {
  return challan.status === 'unpaid' && new Date(challan.due_date) < today;
}

export default function UserDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [challans, setChallans]   = useState([]);
  const [vehicles, setVehicles]   = useState([]);
  const [loading, setLoading]     = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/api/user/challans').then(r => setChallans(r.data?.data?.challans ?? [])).catch(() => {}),
      api.get('/api/user/vehicles').then(r => setVehicles(r.data?.data?.vehicles ?? [])).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  // --- derived stats ---
  const unpaidChallans  = useMemo(() => challans.filter(c => c.status === 'unpaid'), [challans]);
  const overdueChallans = useMemo(() => unpaidChallans.filter(isOverdue), [unpaidChallans]);
  const stolenVehicles  = useMemo(() => vehicles.filter(v => v.status === 'stolen'), [vehicles]);

  const amountDue = useMemo(
    () => unpaidChallans.reduce((s, c) => s + Number(c.total_fine ?? 0), 0),
    [unpaidChallans],
  );

  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const paidThisMonth = useMemo(
    () => challans.filter(c => c.status === 'paid' && new Date(c.challan_date) >= firstOfMonth).length,
    [challans], // eslint-disable-line
  );

  const recentChallans = useMemo(() => challans.slice(0, 5), [challans]);

  if (loading) return <div style={{ color: 'var(--text2)', fontSize: 13, padding: 24 }}>Loading…</div>;

  return (
    <div>
      <div className="ph">
        <h1>🏠 Citizen Dashboard</h1>
        <p>Welcome back, {user?.name} — your traffic compliance overview</p>
      </div>

      {/* Alert banners */}
      {overdueChallans.length > 0 && (
        <div className="alert-b alert-d" style={{ marginBottom: 10 }}>
          🚨 You have <strong>{overdueChallans.length}</strong> overdue unpaid challan(s). Late fees are accumulating.
          <button
            className="btn btn-dan btn-sm"
            style={{ marginLeft: 12 }}
            onClick={() => navigate('/user/pay')}
          >
            Pay Now
          </button>
        </div>
      )}
      {stolenVehicles.length > 0 && (
        <div className="alert-b alert-d" style={{ marginBottom: 10 }}>
          🚨 <strong>{stolenVehicles.map(v => v.vehicle_number).join(', ')}</strong> is reported as stolen. Contact authorities immediately.
        </div>
      )}

      {/* Stat cards */}
      <div className="stats-grid" style={{ marginBottom: 16 }}>
        <StatCard icon="🚗" label="Linked Vehicles"  value={vehicles.length}     trend="Max 2 vehicles" />
        <StatCard icon="📋" label="Total Challans"   value={challans.length}     trend="Across all vehicles" />
        <StatCard icon="💰" label="Amount Due"        value={fmtMoney(amountDue)} trend={`${unpaidChallans.length} unpaid`}
                  valueClass={amountDue > 0 ? 'trd' : 'tc'} />
        <StatCard icon="✅" label="Paid This Month"  value={paidThisMonth}       trend="Current month" />
      </div>

      <div className="grid2">
        {/* Recent challans */}
        <div className="card">
          <div className="card-hd">
            <span className="card-title">📋 Recent Challans</span>
            <Link to="/user/challans" className="btn btn-sec btn-sm">View All</Link>
          </div>
          {recentChallans.length === 0 ? (
            <div className="empty"><div className="ei">📭</div><p>No challans on linked vehicles</p></div>
          ) : (
            <div className="tbl-wrap">
              <table>
                <thead>
                  <tr><th>#ID</th><th>Vehicle</th><th>Total</th><th>Status</th><th></th></tr>
                </thead>
                <tbody>
                  {recentChallans.map(c => (
                    <tr key={c.challan_id} style={isOverdue(c) ? { background: 'rgba(239,68,68,0.05)' } : {}}>
                      <td className="tb">#{c.challan_id}</td>
                      <td style={{ fontWeight: 600, fontSize: 12 }}>{c.vehicle_number}</td>
                      <td className="ty" style={{ fontWeight: 600 }}>{fmtMoney(c.total_fine)}</td>
                      <td>
                        <Badge status={isOverdue(c) ? 'unpaid' : c.status} label={isOverdue(c) ? 'OVERDUE' : undefined} />
                      </td>
                      <td>
                        {c.status === 'unpaid' && (
                          <Link to="/user/pay" className="btn btn-suc btn-sm">Pay</Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Vehicle summary cards */}
        <div className="card">
          <div className="card-hd">
            <span className="card-title">🚗 My Vehicles</span>
            <Link to="/user/vehicles" className="btn btn-sec btn-sm">Manage</Link>
          </div>
          {vehicles.length === 0 ? (
            <div className="empty">
              <div className="ei">🚗</div>
              <p>No vehicles linked yet</p>
              <Link to="/user/vehicles" className="btn btn-primary btn-sm" style={{ marginTop: 8 }}>Link a Vehicle</Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {vehicles.slice(0, 2).map(v => (
                <div key={v.vehicle_id} style={{
                  background: 'var(--bg3)', borderRadius: 10,
                  padding: '12px 14px', border: '1px solid var(--border)',
                }}>
                  {v.status === 'stolen' && (
                    <div style={{ fontSize: 11, color: '#fca5a5', fontWeight: 600, marginBottom: 6 }}>🚨 STOLEN</div>
                  )}
                  <div style={{ fontFamily: 'monospace', fontSize: 16, fontWeight: 700, letterSpacing: 1.5, marginBottom: 4 }}>
                    {v.vehicle_number}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: 'var(--text2)' }}>{v.vehicle_type}</span>
                    <Badge
                      status={v.status === 'claimed' ? 'active' : v.status === 'stolen' ? 'stolen' : 'unclaimed'}
                      label={v.status}
                    />
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>
                    Insurance: <span style={{ color: 'var(--text2)' }}>Not on record</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick actions */}
      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-hd"><span className="card-title">Quick Actions</span></div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/user/pay"      className="btn btn-suc">💳 Pay a Fine</Link>
          <Link to="/user/challans" className="btn btn-sec">📋 My Challans</Link>
          <Link to="/user/dispute"  className="btn btn-warn">⚖️ Raise Dispute</Link>
          <Link to="/user/vehicles" className="btn btn-sec">🚗 Manage Vehicles</Link>
          <Link to="/user/payments" className="btn btn-sec">🧾 Payment History</Link>
        </div>
      </div>
    </div>
  );
}
