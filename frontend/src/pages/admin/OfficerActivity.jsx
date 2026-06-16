import React, { useState, useEffect } from 'react';
import { useModal } from '../../components/ui/Modal';
import api from '../../services/api';
import Badge from '../../components/ui/Badge';
import StatCard from '../../components/ui/StatCard';
import { fmtDate, fmtDateTime, fmtMoney } from '../../utils/format';

// ── helpers ────────────────────────────────────────────────────────────────

function pct(n) {
  return n != null ? (Number(n) * 100).toFixed(1) + '%' : '—';
}

function fmtDuration(minutes) {
  if (minutes == null) return '—';
  const m = Number(minutes);
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}h ${m % 60}m` : `${m}m`;
}

function timePart(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function weekAgo() {
  return Date.now() - 7 * 24 * 60 * 60 * 1000;
}

// ── sub-components ─────────────────────────────────────────────────────────

function RiskBar({ score }) {
  const color = score >= 50 ? '#ef4444' : score >= 20 ? '#f59e0b' : '#10b981';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 7, background: 'rgba(255,255,255,.08)', borderRadius: 4, overflow: 'hidden', minWidth: 60 }}>
        <div style={{ height: '100%', width: `${Math.min(score, 100)}%`, background: color, borderRadius: 4, transition: 'width .4s' }} />
      </div>
      <span style={{ fontSize: 11, color: 'var(--text2)', minWidth: 24 }}>{score}</span>
    </div>
  );
}

function AnomalyFlag({ flag }) {
  const isTime = flag === 'TIME_ANOMALY';
  return (
    <span style={{
      display: 'inline-block', marginRight: 4,
      padding: '2px 7px', borderRadius: 4, fontSize: 10, fontWeight: 700,
      background: isTime ? 'rgba(239,68,68,.18)' : 'rgba(245,158,11,.18)',
      color: isTime ? '#fca5a5' : '#fcd34d',
    }}>
      {isTime ? '⏰ TIME' : '📍 LOCATION'}
    </span>
  );
}

function shiftPatternBadges(shift) {
  const mins = Number(shift.duration_minutes ?? 0);
  const challans = Number(shift.challans_in_shift ?? 0);
  const badges = [];
  if (challans === 0 && mins > 120 && shift.status !== 'active') {
    badges.push({ label: 'Idle Shift',    color: 'var(--text3)',   bg: 'rgba(100,116,139,.15)' });
  }
  if (challans > 15) {
    badges.push({ label: 'High Volume',   color: '#fcd34d',        bg: 'rgba(245,158,11,.15)' });
  }
  if (shift.status === 'active' && mins > 720) {
    badges.push({ label: 'Shift Not Ended', color: '#fca5a5',      bg: 'rgba(239,68,68,.15)' });
  }
  return badges;
}

// ── Shift detail modal body ────────────────────────────────────────────────

function ShiftDetailBody({ shift }) {
  const [challans, setChallans] = useState([]);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    api.get(`/api/admin/shifts/${shift.shift_id}/challans`)
      .then(r => setChallans(r.data?.data?.challans ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [shift.shift_id]);

  const anomalyCount = challans.filter(c => c.anomaly_flags).length;

  return (
    <div>
      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', fontSize: 13, marginBottom: 16 }}>
        {[['OFFICER', shift.officer_name + (shift.badge_number ? ` (${shift.badge_number})` : '')],
          ['DATE',    fmtDate(shift.shift_start)],
          ['START',   timePart(shift.shift_start)],
          ['END',     shift.shift_end ? timePart(shift.shift_end) : '—'],
          ['DURATION',fmtDuration(shift.duration_minutes)],
          ['BEAT',    shift.beat_area || '—'],
        ].map(([label, val]) => (
          <div key={label}>
            <div style={{ fontSize: 10, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 3 }}>{label}</div>
            <strong>{val}</strong>
          </div>
        ))}
        <div>
          <div style={{ fontSize: 10, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 3 }}>STATUS</div>
          <Badge status={shift.status === 'active' ? 'active' : 'paid'} label={shift.status} />
        </div>
      </div>

      {anomalyCount > 0 && (
        <div className="alert-b alert-d" style={{ marginBottom: 12 }}>
          ⚠️ {anomalyCount} challan{anomalyCount !== 1 ? 's' : ''} with anomaly flags in this shift
        </div>
      )}

      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>
        Challans Issued ({loading ? '…' : challans.length})
      </div>

      {loading ? (
        <div style={{ color: 'var(--text3)', fontSize: 13, padding: '12px 0' }}>Loading…</div>
      ) : challans.length === 0 ? (
        <div style={{ color: 'var(--text3)', fontSize: 13 }}>No challans issued during this shift.</div>
      ) : (
        <div className="tbl-wrap">
          <table>
            <thead>
              <tr><th>#</th><th>Vehicle</th><th>Violation</th><th>Fine</th><th>Status</th><th>Flags</th></tr>
            </thead>
            <tbody>
              {challans.map(c => (
                <tr key={c.challan_id}>
                  <td style={{ fontWeight: 600, color: 'var(--accent2)' }}>#{c.challan_id}</td>
                  <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{c.vehicle_number}</td>
                  <td>{c.violation_name}</td>
                  <td>{fmtMoney(c.fine_amount ?? c.base_fine)}</td>
                  <td><Badge status={c.status} label={c.status} /></td>
                  <td>
                    {c.anomaly_flags
                      ? c.anomaly_flags.split(',').map(f => <AnomalyFlag key={f} flag={f.trim()} />)
                      : <span style={{ color: 'var(--green)', fontSize: 11 }}>✓</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Anomaly challan detail modal ───────────────────────────────────────────

function AnomalyDetailBody({ anomaly }) {
  return (
    <div>
      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', fontSize: 13, marginBottom: 16 }}>
        {[['CHALLAN',  `#${anomaly.challan_id}`],
          ['VEHICLE',  anomaly.vehicle_number],
          ['VIOLATION',anomaly.violation_name],
          ['OFFICER',  `${anomaly.officer_name} (${anomaly.badge_number})`],
          ['LOCATION', anomaly.location],
          ['DATE',     fmtDateTime(anomaly.challan_date)],
          ['FINE',     fmtMoney(anomaly.fine_amount ?? anomaly.base_fine)],
        ].map(([label, val]) => (
          <div key={label} style={{ minWidth: 100 }}>
            <div style={{ fontSize: 10, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 3 }}>{label}</div>
            <strong style={{ wordBreak: 'break-word' }}>{val}</strong>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 8 }}>
        <div style={{ fontSize: 10, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>Anomaly Flags</div>
        {anomaly.anomaly_flags?.split(',').map(f => <AnomalyFlag key={f} flag={f.trim()} />)}
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function OfficerActivity() {
  const { openModal } = useModal();

  const [officers,  setOfficers]  = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const [allShifts, setAllShifts] = useState([]);
  const [selected,  setSelected]  = useState(null); // selected officer object
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/api/admin/analytics/officers').then(r => setOfficers(r.data?.data?.officers ?? [])).catch(() => {}),
      api.get('/api/admin/anomalies').then(r => setAnomalies(r.data?.data?.anomalies ?? [])).catch(() => {}),
      api.get('/api/admin/shifts').then(r => setAllShifts(r.data?.data?.shifts ?? [])).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  // ── Derived stats ──────────────────────────────────────────────────────
  const onDutyCount       = allShifts.filter(s => s.status === 'active').length;
  const anomaliesThisWeek = anomalies.filter(a => new Date(a.challan_date).getTime() > weekAgo()).length;
  const avgPerShift       = allShifts.length > 0
    ? (allShifts.reduce((n, s) => n + Number(s.challans_in_shift ?? 0), 0) / allShifts.length).toFixed(1)
    : '0';
  const highRiskCount     = officers.filter(o => o.risk_level === 'HIGH').length;

  const displayedShifts   = selected
    ? allShifts.filter(s => Number(s.officer_id) === Number(selected.user_id))
    : allShifts.slice(0, 50); // show 50 most recent when no officer selected

  function openShiftDetail(shift) {
    openModal({
      title: `Shift #${shift.shift_id} — ${shift.officer_name}`,
      size:  'large',
      body:  <ShiftDetailBody shift={shift} />,
    });
  }

  function openAnomalyDetail(anomaly) {
    openModal({
      title: `Challan #${anomaly.challan_id} — Anomaly Detail`,
      size:  'default',
      body:  <AnomalyDetailBody anomaly={anomaly} />,
    });
  }

  if (loading) {
    return (
      <div>
        <div className="ph"><h1>🔍 Officer Activity</h1></div>
        <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Loading…</div>
      </div>
    );
  }

  return (
    <div>
      <div className="ph">
        <h1>🔍 Officer Activity</h1>
        <p>Risk scores, anomaly feed, and shift monitoring — sorted by highest risk first</p>
      </div>

      {/* ── SECTION 1: Officer Risk Overview ─────────────────── */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>Officer Risk Overview</div>
          {selected && (
            <button
              className="btn btn-sec btn-sm"
              onClick={() => setSelected(null)}
            >
              ✕ Clear filter
            </button>
          )}
        </div>

        {officers.length === 0 ? (
          <div className="empty"><div className="ei">👮</div><p>No officer data</p></div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Officer</th>
                  <th>Badge</th>
                  <th>Challans</th>
                  <th>Cancel Rate</th>
                  <th>Dispute Accept</th>
                  <th>Anomalies</th>
                  <th>Risk Score</th>
                  <th>Risk Level</th>
                </tr>
              </thead>
              <tbody>
                {officers.map(o => {
                  const isActive = selected?.user_id === o.user_id;
                  return (
                    <tr
                      key={o.user_id}
                      style={{
                        cursor: 'pointer',
                        background: isActive ? 'rgba(59,130,246,.12)' : undefined,
                      }}
                      onClick={() => setSelected(isActive ? null : o)}
                    >
                      <td style={{ fontWeight: 600 }}>{o.officer_name}</td>
                      <td style={{ fontFamily: 'monospace', color: 'var(--text2)' }}>{o.badge_number || '—'}</td>
                      <td style={{ textAlign: 'center' }}>{o.total_challans}</td>
                      <td style={{ color: o.cancellation_rate > 0.1 ? 'var(--yellow)' : 'var(--text2)' }}>
                        {pct(o.cancellation_rate)}
                      </td>
                      <td style={{ color: o.dispute_acceptance_rate > 0.3 ? 'var(--red)' : 'var(--text2)' }}>
                        {pct(o.dispute_acceptance_rate)}
                      </td>
                      <td style={{ textAlign: 'center', color: o.anomaly_count > 0 ? 'var(--red)' : 'var(--green)', fontWeight: 600 }}>
                        {o.anomaly_count}
                      </td>
                      <td style={{ minWidth: 120 }}>
                        <RiskBar score={o.risk_score} />
                      </td>
                      <td>
                        <Badge
                          status={o.risk_level === 'HIGH' ? 'unpaid' : o.risk_level === 'MEDIUM' ? 'warning' : 'active'}
                          label={o.risk_level}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div style={{ marginTop: 8, fontSize: 11, color: 'var(--text3)' }}>
          Click a row to filter shift history below · Click again to deselect
        </div>
      </div>

      {/* ── SECTION 4: Quick Stats (between sections) ────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14, marginBottom: 20 }}>
        <StatCard icon="🟢" label="Officers On Duty"      value={onDutyCount} />
        <StatCard icon="⚠️" label="Anomalies This Week"   value={anomaliesThisWeek} />
        <StatCard icon="📊" label="Avg Challans / Shift"  value={avgPerShift} />
        <StatCard icon="🔴" label="High Risk Officers"    value={highRiskCount} />
      </div>

      {/* ── SECTION 2: Recent Anomalies Feed ─────────────────── */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          ⚠️ Recent Anomalies
          {anomalies.length > 0 && <span className="badge bu">{anomalies.length}</span>}
        </div>

        {anomalies.length === 0 ? (
          <div className="alert-b alert-s">✅ No anomalies detected across all officers</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {anomalies.map(a => {
              const flags = (a.anomaly_flags ?? '').split(',').map(f => f.trim()).filter(Boolean);
              const hasTime = flags.includes('TIME_ANOMALY');
              const borderColor = hasTime ? 'var(--red)' : 'var(--yellow)';
              return (
                <div
                  key={a.challan_id}
                  style={{
                    display: 'flex', alignItems: 'flex-start', gap: 12,
                    padding: '10px 14px',
                    background: 'var(--bg3)', borderRadius: 8,
                    borderLeft: `3px solid ${borderColor}`,
                  }}
                >
                  {/* Timeline icon */}
                  <div style={{ width: 32, height: 32, borderRadius: 8, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: hasTime ? 'rgba(239,68,68,.15)' : 'rgba(245,158,11,.15)', fontSize: 14 }}>
                    {hasTime ? '⏰' : '📍'}
                  </div>

                  {/* Details */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 }}>
                      <span style={{ fontWeight: 600, fontSize: 13 }}>{a.officer_name}</span>
                      <span style={{ color: 'var(--text3)', fontSize: 11, fontFamily: 'monospace' }}>{a.badge_number}</span>
                      <span style={{ color: 'var(--text3)', fontSize: 11 }}>·</span>
                      <span style={{ color: 'var(--accent2)', fontSize: 12, fontWeight: 600 }}>#{a.challan_id}</span>
                      <span style={{ color: 'var(--text3)', fontSize: 11, fontFamily: 'monospace' }}>{a.vehicle_number}</span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 4 }}>
                      {a.location}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {flags.map(f => <AnomalyFlag key={f} flag={f} />)}
                      <span style={{ color: 'var(--text3)', fontSize: 10, marginLeft: 4 }}>
                        {fmtDateTime(a.challan_date)}
                      </span>
                    </div>
                  </div>

                  {/* Action */}
                  <button
                    className="btn btn-sec btn-sm"
                    style={{ flexShrink: 0, fontSize: 11 }}
                    onClick={() => openAnomalyDetail(a)}
                  >
                    View
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── SECTION 3: Shift History ──────────────────────────── */}
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14 }}>
          {selected
            ? `${selected.officer_name}'s Shifts (${displayedShifts.length})`
            : `All Shifts — 50 Most Recent`}
        </div>

        {displayedShifts.length === 0 ? (
          <div className="empty"><div className="ei">🕐</div><p>No shifts found</p></div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Shift #</th>
                  {!selected && <th>Officer</th>}
                  <th>Date</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Duration</th>
                  <th>Beat</th>
                  <th>Challans</th>
                  <th>Status</th>
                  <th>Flags</th>
                </tr>
              </thead>
              <tbody>
                {displayedShifts.map(s => {
                  const badges = shiftPatternBadges(s);
                  return (
                    <tr
                      key={s.shift_id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => openShiftDetail(s)}
                    >
                      <td style={{ fontWeight: 600, color: 'var(--accent2)' }}>#{s.shift_id}</td>
                      {!selected && (
                        <td>
                          <div style={{ fontWeight: 600, fontSize: 12 }}>{s.officer_name}</div>
                          <div style={{ fontSize: 10, color: 'var(--text3)', fontFamily: 'monospace' }}>{s.badge_number}</div>
                        </td>
                      )}
                      <td>{fmtDate(s.shift_start)}</td>
                      <td style={{ fontFamily: 'monospace' }}>{timePart(s.shift_start)}</td>
                      <td style={{ fontFamily: 'monospace' }}>
                        {s.shift_end
                          ? timePart(s.shift_end)
                          : <span style={{ color: 'var(--green)', fontWeight: 600 }}>Active</span>}
                      </td>
                      <td>{fmtDuration(s.duration_minutes)}</td>
                      <td style={{ color: 'var(--text2)' }}>{s.beat_area || '—'}</td>
                      <td style={{ fontWeight: 600, textAlign: 'center' }}>{Number(s.challans_in_shift ?? 0)}</td>
                      <td>
                        <Badge status={s.status === 'active' ? 'active' : 'paid'} label={s.status} />
                      </td>
                      <td>
                        {badges.map(b => (
                          <span
                            key={b.label}
                            style={{
                              display: 'inline-block', marginRight: 4,
                              padding: '2px 6px', borderRadius: 4,
                              fontSize: 10, fontWeight: 700,
                              color: b.color, background: b.bg,
                            }}
                          >
                            {b.label}
                          </span>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
