import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import Badge from '../../components/ui/Badge';
import { fmtMoney, fmtDate } from '../../utils/format';

function RiskBar({ score }) {
  const color = score >= 50 ? '#ef4444' : score >= 20 ? '#f59e0b' : '#10b981';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 8, background: 'var(--bg1)', borderRadius: 4, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${Math.min(score, 100)}%`, background: color, borderRadius: 4, transition: 'width 0.4s' }} />
      </div>
      <span style={{ fontSize: 11, color: 'var(--text2)', minWidth: 28 }}>{score}</span>
    </div>
  );
}

export default function AdminAnalytics() {
  const [officers,   setOfficers]   = useState([]);
  const [offenders,  setOffenders]  = useState([]);
  const [patterns,   setPatterns]   = useState([]);
  const [referrals,  setReferrals]  = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [jurisdictions, setJurisdictions] = useState([]);
  const [jFilter,    setJFilter]    = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/api/admin/analytics/officers').then(r => setOfficers(r.data?.data?.officers ?? [])).catch(() => {}),
      api.get('/api/admin/analytics/habitual-offenders').then(r => setOffenders(r.data?.data?.offenders ?? [])).catch(() => {}),
      api.get('/api/admin/analytics/patterns').then(r => setPatterns(r.data?.data?.patterns ?? [])).catch(() => {}),
      api.get('/api/admin/court-referrals').then(r => setReferrals(r.data?.data?.referrals ?? [])).catch(() => {}),
      api.get('/api/admin/jurisdictions').then(r => setJurisdictions(r.data?.data?.jurisdictions ?? [])).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  function refetch() {
    const params = jFilter ? `?jurisdiction_id=${jFilter}` : '';
    Promise.all([
      api.get(`/api/admin/analytics/officers${params}`).then(r => setOfficers(r.data?.data?.officers ?? [])).catch(() => {}),
      api.get(`/api/admin/analytics/habitual-offenders${params}`).then(r => setOffenders(r.data?.data?.offenders ?? [])).catch(() => {}),
      api.get(`/api/admin/analytics/patterns${params}`).then(r => setPatterns(r.data?.data?.patterns ?? [])).catch(() => {}),
      api.get(`/api/admin/court-referrals${params}`).then(r => setReferrals(r.data?.data?.referrals ?? [])).catch(() => {}),
    ]);
  }

  function pct(n) { return n != null ? (Number(n) * 100).toFixed(1) + '%' : '—'; }

  if (loading) return <div style={{ color: 'var(--text2)', fontSize: 13, padding: 24 }}>Loading analytics…</div>;

  return (
    <div>
      <div className="ph">
        <h1>📈 Analytics</h1>
        <p>Smart enforcement intelligence — risk scores, patterns, habitual offenders</p>
      </div>

      {/* Jurisdiction filter */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <select className="inp" style={{ maxWidth: 200 }} value={jFilter} onChange={e => { setJFilter(e.target.value); setTimeout(refetch, 0); }}>
            <option value="">All Jurisdictions</option>
            {jurisdictions.map(j => <option key={j.jurisdiction_id} value={j.jurisdiction_id}>{j.name}</option>)}
          </select>
        </div>
      </div>

      {/* Section 1 — Officer Risk */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-hd"><span className="card-title">👮 Officer Risk Scores</span></div>
        {officers.length === 0 ? (
          <div className="empty"><div className="ei">👮</div><p>No officer data</p></div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Officer</th><th>Badge</th><th>Challans</th>
                  <th>Cancel Rate</th><th>Dispute Acc.</th><th>Anomalies</th>
                  <th>Risk Score</th><th>Level</th>
                </tr>
              </thead>
              <tbody>
                {officers.map(o => (
                  <tr key={o.user_id}>
                    <td style={{ fontWeight: 600 }}>{o.officer_name}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{o.badge_number}</td>
                    <td className="tb">{o.total_challans}</td>
                    <td className="tb" style={{ color: o.cancellation_rate > 0.2 ? '#f87171' : 'var(--text2)' }}>{pct(o.cancellation_rate)}</td>
                    <td className="tb" style={{ color: o.dispute_acceptance_rate > 0.3 ? '#f87171' : 'var(--text2)' }}>{pct(o.dispute_acceptance_rate)}</td>
                    <td className="tb" style={{ color: o.anomaly_count > 0 ? '#f59e0b' : 'var(--text2)' }}>{o.anomaly_count}</td>
                    <td style={{ minWidth: 140 }}><RiskBar score={o.risk_score} /></td>
                    <td>
                      <Badge
                        status={o.risk_level === 'HIGH' ? 'unpaid' : o.risk_level === 'MEDIUM' ? 'pending' : 'active'}
                        label={o.risk_level}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 2 — Habitual Offenders */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-hd">
          <span className="card-title">🚨 Habitual Offenders (Top {offenders.length})</span>
        </div>
        {offenders.length === 0 ? (
          <div className="empty"><div className="ei">✅</div><p>No habitual offenders detected</p></div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr><th>Vehicle</th><th>Owner</th><th>Offenses</th><th>Most Frequent</th><th>Risk</th></tr>
              </thead>
              <tbody>
                {offenders.map(o => (
                  <tr key={o.vehicle_id}>
                    <td style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 700 }}>{o.vehicle_number}</td>
                    <td style={{ fontSize: 12 }}>{o.owner_name}</td>
                    <td className="tb" style={{ fontWeight: 700, color: o.total_offenses >= 5 ? '#ef4444' : 'var(--text1)' }}>{o.total_offenses}</td>
                    <td style={{ fontSize: 12 }}>{o.most_frequent_violation ?? '—'}</td>
                    <td>
                      <Badge
                        status={o.risk_level === 'CRITICAL' ? 'unpaid' : o.risk_level === 'HIGH' ? 'warning' : 'pending'}
                        label={o.risk_level}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 3 — Violation Patterns */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-hd">
          <span className="card-title">🔁 Violation Patterns (Last 30 Days)</span>
        </div>
        {patterns.length === 0 ? (
          <div className="empty"><div className="ei">📊</div><p>No recurring patterns detected</p></div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
            {patterns.map((p, i) => (
              <div key={i} style={{ background: 'var(--bg3)', borderRadius: 10, padding: '14px 16px', border: '1px solid var(--border)' }}>
                <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{p.vehicle_number}</div>
                <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 6 }}>{p.violation_name}</div>
                <div style={{ display: 'flex', gap: 12, fontSize: 12, color: 'var(--text3)', marginBottom: 8 }}>
                  <span>Occurrences: <strong style={{ color: 'var(--text1)' }}>{p.occurrence_count}</strong></span>
                  <span>Over: <strong style={{ color: 'var(--text1)' }}>{p.days_span} days</strong></span>
                </div>
                <div style={{
                  background: 'rgba(16,185,129,0.1)', borderRadius: 6, padding: '6px 10px',
                  fontSize: 12, color: '#6ee7b7', border: '1px solid rgba(16,185,129,0.2)',
                }}>
                  💡 {p.recommendation}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 4 — Court Referrals */}
      <div className="card">
        <div className="card-hd">
          <span className="card-title">🏛️ Court Referrals</span>
          {referrals.length > 0 && <Badge status="unpaid" label={`${referrals.length} cases`} />}
        </div>
        {referrals.length === 0 ? (
          <div className="empty"><div className="ei">🏛️</div><p>No court referrals</p></div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr><th>#ID</th><th>Vehicle</th><th>Violation</th><th>Severity</th><th>Date</th><th>Officer</th><th>Status</th></tr>
              </thead>
              <tbody>
                {referrals.map(r => (
                  <tr key={r.challan_id}>
                    <td className="tb">#{r.challan_id}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700 }}>{r.vehicle_number}</td>
                    <td style={{ fontSize: 12 }}>{r.violation_name}</td>
                    <td><Badge status="unpaid" label={r.severity} /></td>
                    <td className="tb">{fmtDate(r.challan_date)}</td>
                    <td style={{ fontSize: 12 }}>{r.officer_name}</td>
                    <td><Badge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
