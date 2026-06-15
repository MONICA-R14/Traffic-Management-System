import React, { useState, useEffect, useMemo } from 'react';
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts';
import api from '../../services/api';
import StatCard from '../../components/ui/StatCard';
import Badge from '../../components/ui/Badge';
import OfficerCarousel from '../../components/OfficerCarousel';
import { fmtMoney, fmtDate } from '../../utils/format';

const PIE_COLORS = { paid: '#10b981', unpaid: '#f59e0b', disputed: '#6366f1', cancelled: '#6b7280' };

function shortDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

export default function AdminDashboard() {
  const [stats,      setStats]      = useState(null);
  const [anomalies,  setAnomalies]  = useState([]);
  const [referrals,  setReferrals]  = useState([]);
  const [loading,    setLoading]    = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/api/admin/dashboard').then(r => setStats(r.data?.data?.stats ?? null)).catch(() => {}),
      api.get('/api/admin/anomalies').then(r => setAnomalies(r.data?.data?.anomalies ?? [])).catch(() => {}),
      api.get('/api/admin/court-referrals').then(r => setReferrals(r.data?.data?.referrals ?? [])).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  const dailyData = useMemo(() => (stats?.daily_challans ?? []).map(d => ({
    name: shortDate(d.date),
    challans: d.count,
  })), [stats]);

  const pieData = useMemo(() => [
    { name: 'Paid',      value: stats?.paid_challans ?? 0,     fill: PIE_COLORS.paid },
    { name: 'Unpaid',    value: stats?.unpaid_challans ?? 0,   fill: PIE_COLORS.unpaid },
    { name: 'Disputed',  value: stats?.disputed_challans ?? 0, fill: PIE_COLORS.disputed },
    { name: 'Cancelled', value: stats?.cancelled_challans ?? 0,fill: PIE_COLORS.cancelled },
  ].filter(d => d.value > 0), [stats]);

  if (loading) return <div style={{ color: 'var(--text2)', fontSize: 13, padding: 24 }}>Loading dashboard…</div>;

  return (
    <div>
      <div className="ph">
        <h1>📊 Admin Dashboard</h1>
        <p>System overview — real-time traffic enforcement metrics</p>
      </div>

      {/* Alert banners */}
      {anomalies.length > 0 && (
        <div className="alert-b alert-w" style={{ marginBottom: 10 }}>
          ⚠️ <strong>{anomalies.length}</strong> challan(s) with anomaly flags detected. Review in Analytics.
        </div>
      )}
      {referrals.length > 0 && (
        <div className="alert-b alert-d" style={{ marginBottom: 10 }}>
          🏛️ <strong>{referrals.length}</strong> critical challan(s) flagged for court referral.
        </div>
      )}

      {/* 6 Stat cards */}
      <div className="stats-grid" style={{ marginBottom: 16 }}>
        <StatCard icon="📋" label="Total Challans"      value={stats?.total_challans ?? 0}    trend="All time" />
        <StatCard icon="✅" label="Paid Challans"       value={stats?.paid_challans ?? 0}      trend={`Revenue: ${fmtMoney(stats?.total_revenue ?? 0)}`} valueClass="tc" />
        <StatCard icon="⏳" label="Unpaid Challans"     value={stats?.unpaid_challans ?? 0}    trend="Pending collection" valueClass={stats?.unpaid_challans > 0 ? 'tw' : ''} />
        <StatCard icon="⚖️" label="Pending Disputes"   value={stats?.pending_disputes ?? 0}   trend="Awaiting review" valueClass={stats?.pending_disputes > 0 ? 'tw' : ''} />
        <StatCard icon="👮" label="Active Officers"     value={`${stats?.active_officers ?? 0} / ${stats?.officer_count ?? 0}`} trend="Active / Total" />
        <StatCard icon="🚗" label="Registered Vehicles" value={stats?.registered_vehicles ?? 0} trend="In system" />
      </div>

      {/* Charts row */}
      <div className="grid2" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-hd"><span className="card-title">📈 Daily Challans — Last 7 Days</span></div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={dailyData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="name" tick={{ fill: 'var(--text3)', fontSize: 11 }} />
              <YAxis tick={{ fill: 'var(--text3)', fontSize: 11 }} allowDecimals={false} />
              <Tooltip
                contentStyle={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: 'var(--text1)' }}
              />
              <Bar dataKey="challans" fill="var(--ac)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-hd"><span className="card-title">🥧 Challan Status Breakdown</span></div>
          {pieData.length === 0 ? (
            <div className="empty"><div className="ei">📭</div><p>No challan data</p></div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                  {pieData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: 'var(--text2)' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Officer Carousel */}
      <OfficerCarousel />

      {/* Anomaly alerts */}
      {anomalies.length > 0 && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-hd">
            <span className="card-title">🚨 Anomaly Alerts</span>
            <Badge status="unpaid" label={`${anomalies.length} flagged`} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {anomalies.slice(0, 3).map(a => (
              <div key={a.challan_id} style={{
                background: 'rgba(245,158,11,0.08)', borderRadius: 8, padding: '10px 14px',
                border: '1px solid rgba(245,158,11,0.25)', display: 'flex', alignItems: 'center', gap: 12,
              }}>
                <span style={{ fontSize: 18 }}>⚠️</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Challan #{a.challan_id} — {a.vehicle_number}</div>
                  <div style={{ fontSize: 11, color: 'var(--text2)' }}>
                    Officer: {a.officer_name} ({a.badge_number}) · {a.anomaly_flags}
                  </div>
                </div>
                <span style={{ fontSize: 11, color: 'var(--text3)' }}>{fmtDate(a.challan_date)}</span>
              </div>
            ))}
            {anomalies.length > 3 && (
              <div style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 4 }}>
                +{anomalies.length - 3} more anomalies — view in Analytics
              </div>
            )}
          </div>
        </div>
      )}

      {/* Court referrals */}
      {referrals.length > 0 && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-hd">
            <span className="card-title">🏛️ Court Referrals</span>
            <Badge status="disputed" label={`${referrals.length} cases`} />
          </div>
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr><th>#ID</th><th>Vehicle</th><th>Violation</th><th>Date</th><th>Officer</th><th>Status</th></tr>
              </thead>
              <tbody>
                {referrals.slice(0, 5).map(r => (
                  <tr key={r.challan_id}>
                    <td className="tb">#{r.challan_id}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700 }}>{r.vehicle_number}</td>
                    <td style={{ fontSize: 12 }}>{r.violation_name}</td>
                    <td className="tb">{fmtDate(r.challan_date)}</td>
                    <td style={{ fontSize: 12 }}>{r.officer_name}</td>
                    <td><Badge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
