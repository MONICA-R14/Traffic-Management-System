import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import StatCard from '../../components/ui/StatCard';
import Badge from '../../components/ui/Badge';
import { fmtMoney, fmtDate, fmtDateTime } from '../../utils/format';

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: '#0a1628', border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: 8, padding: '8px 12px', fontSize: 12,
    }}>
      <div style={{ color: '#e2e8f0' }}>{label}</div>
      <div style={{ color: '#3b82f6', fontWeight: 600 }}>{payload[0].value} challans</div>
    </div>
  );
}

function dayKey(d) {
  if (!d) return '';
  return String(d).split('T')[0];
}

export default function OfficerDashboard() {
  const { user } = useAuth();
  const [profile, setProfile]       = useState(null);
  const [challans, setChallans]     = useState([]);
  const [shifts, setShifts]         = useState([]);
  const [activeShift, setActiveShift] = useState(null);
  const [anomalyCount, setAnomalyCount] = useState(0);
  const [loading, setLoading]       = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/api/officer/profile').then(r => setProfile(r.data?.data?.profile ?? null)).catch(() => {}),
      api.get('/api/officer/challans').then(r => setChallans(r.data?.data?.challans ?? [])).catch(() => {}),
      api.get('/api/officer/shifts').then(r => setShifts(r.data?.data?.shifts ?? [])).catch(() => {}),
      api.get('/api/officer/shift/active').then(r => setActiveShift(r.data?.data?.shift ?? null)).catch(() => {}),
      api.get('/api/officer/anomalies/count').then(r => setAnomalyCount(r.data?.data?.count ?? 0)).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  const today = useMemo(() => new Date().toISOString().split('T')[0], []);

  const todayChallans = useMemo(
    () => challans.filter(c => dayKey(c.challan_date) === today || dayKey(c.created_at) === today),
    [challans, today],
  );

  const unpaidCount = useMemo(
    () => challans.filter(c => c.status === 'unpaid').length,
    [challans],
  );

  const chartData = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now);
      d.setDate(d.getDate() - (6 - i));
      const key = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
      return {
        date: label,
        challans: challans.filter(c => dayKey(c.challan_date) === key || dayKey(c.created_at) === key).length,
      };
    });
  }, [challans]);

  const recentChallans = useMemo(() => challans.slice(0, 5), [challans]);

  const todayShifts = useMemo(() => {
    return shifts.filter(s => dayKey(s.shift_start) === today || s.status === 'active');
  }, [shifts, today]);

  function shiftDuration(s) {
    if (!s?.shift_start) return '—';
    const start = new Date(s.shift_start);
    const end = s.shift_end ? new Date(s.shift_end) : new Date();
    const mins = Math.round((end - start) / 60000);
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  }

  if (loading) {
    return (
      <div style={{ color: 'var(--text2)', fontSize: 13, padding: 24 }}>Loading dashboard…</div>
    );
  }

  const displayProfile = profile ?? { name: user?.name, badge_number: '—', jurisdiction_name: '—' };

  return (
    <div>
      <div className="ph">
        <h1>🏠 Officer Dashboard</h1>
        <p>Welcome back, {displayProfile.name} — field operations portal</p>
      </div>

      {/* Profile card + active shift */}
      <div className="grid2" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-hd">
            <span className="card-title">👮 Officer Profile</span>
            <Badge status="active" label="On Duty" />
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>{displayProfile.name}</div>
          <div style={{ fontSize: 12, color: 'var(--accent2)', fontWeight: 600, letterSpacing: 1, marginBottom: 8 }}>
            {displayProfile.badge_number ?? '—'}
          </div>
          <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--text2)' }}>
            <span>Zone: <strong style={{ color: 'var(--text)' }}>{displayProfile.jurisdiction_name ?? '—'}</strong></span>
            {displayProfile.phone && <span>📞 {displayProfile.phone}</span>}
          </div>
        </div>

        <div className="card">
          <div className="card-hd">
            <span className="card-title">🕐 Current Shift</span>
            {activeShift
              ? <Badge status="active" label="Active" />
              : <Badge status="neutral" label="No shift" />}
          </div>
          {activeShift ? (
            <>
              <div style={{ fontSize: 13, marginBottom: 6 }}>
                <span style={{ color: 'var(--text2)' }}>Started: </span>
                <strong>{fmtDateTime(activeShift.shift_start)}</strong>
              </div>
              <div style={{ fontSize: 13, marginBottom: 6 }}>
                <span style={{ color: 'var(--text2)' }}>Duration: </span>
                <strong className="tc">{shiftDuration(activeShift)}</strong>
              </div>
              {activeShift.beat_area && (
                <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                  Beat: <strong>{activeShift.beat_area}</strong>
                </div>
              )}
            </>
          ) : (
            <div style={{ fontSize: 13, color: 'var(--text3)' }}>No active shift. Issue a challan to auto-start a shift.</div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="stats-grid" style={{ marginBottom: 16 }}>
        <StatCard icon="📋" label="Today's Challans"  value={todayChallans.length} trend={`${challans.length} total issued`} />
        <StatCard icon="✅" label="Total Issued"       value={challans.length}      trend="All time" />
        <StatCard icon="⏳" label="Pending (Unpaid)"   value={unpaidCount}           trend="Awaiting payment" valueClass={unpaidCount > 5 ? 'trd' : ''} />
        <StatCard icon="⚠️" label="Anomalies Flagged"  value={anomalyCount}          trend="On my challans" valueClass={anomalyCount > 0 ? 'ty' : ''} />
      </div>

      {/* Bar chart */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-hd" style={{ marginBottom: 16 }}>
          <span className="card-title">📈 My Challans — Last 7 Days</span>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fill: '#64748b', fontSize: 11 }}
              axisLine={false} tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: '#64748b', fontSize: 11 }}
              axisLine={false} tickLine={false}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(59,130,246,0.06)' }} />
            <Bar dataKey="challans" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={40} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid2">
        {/* Recent challans mini-table */}
        <div className="card">
          <div className="card-hd">
            <span className="card-title">📋 Recent Challans</span>
            <Link to="/officer/challans" className="btn btn-sec btn-sm">View All</Link>
          </div>
          {recentChallans.length === 0 ? (
            <div className="empty"><div className="ei">📭</div><p>No challans yet</p></div>
          ) : (
            <div className="tbl-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#ID</th>
                    <th>Vehicle</th>
                    <th>Fine</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentChallans.map(c => (
                    <tr key={c.challan_id}>
                      <td className="tb">#{c.challan_id}</td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 12 }}>{c.vehicle_number}</div>
                        <div style={{ fontSize: 10, color: 'var(--text3)' }}>{c.vehicle_type}</div>
                      </td>
                      <td className="ty" style={{ fontWeight: 600 }}>{fmtMoney(c.fine_amount ?? c.total_fine)}</td>
                      <td><Badge status={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Patrol log timeline */}
        <div className="card">
          <div className="card-hd">
            <span className="card-title">🗓️ Today's Patrol Log</span>
          </div>
          {todayShifts.length === 0 ? (
            <div className="empty"><div className="ei">🕐</div><p>No shifts today</p></div>
          ) : (
            <div className="tline">
              {todayShifts.map(s => (
                <div key={s.shift_id} className="tl-item">
                  <div style={{ fontSize: 12, fontWeight: 600, color: s.status === 'active' ? 'var(--green)' : 'var(--text2)' }}>
                    {s.status === 'active' ? '🟢 Active shift' : '✅ Completed'}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2 }}>
                    {fmtDateTime(s.shift_start)}
                    {s.shift_end ? ` → ${fmtDateTime(s.shift_end)}` : ' → Ongoing'}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--accent2)', marginTop: 2, fontWeight: 500 }}>
                    Duration: {shiftDuration(s)}
                    {s.beat_area ? ` • ${s.beat_area}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
            <Link to="/officer/issue-challan" className="btn btn-primary btn-sm">➕ Issue Challan</Link>
            <Link to="/officer/challans" className="btn btn-sec btn-sm">📋 My Challans</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
