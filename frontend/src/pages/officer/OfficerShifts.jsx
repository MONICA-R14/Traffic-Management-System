import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { useModal } from '../../components/ui/Modal';
import api from '../../services/api';
import Badge from '../../components/ui/Badge';
import StatCard from '../../components/ui/StatCard';
import { fmtDate, fmtDateTime, fmtMoney } from '../../utils/format';

// ── helpers ────────────────────────────────────────────────────────────────

function fmtDuration(minutes) {
  if (minutes == null) return '—';
  const total = Number(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function elapsedSince(startStr) {
  const diffMs = Math.max(0, Date.now() - new Date(startStr).getTime());
  const secs = Math.floor(diffMs / 1000);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return h > 0 ? `${h}h ${m}m ${s}s` : `${m}m ${s}s`;
}

function elapsedLabel(startStr) {
  const diffMs = Math.max(0, Date.now() - new Date(startStr).getTime());
  const h = Math.floor(diffMs / 3600000);
  const m = Math.floor((diffMs % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function timePart(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

// ── Shift detail modal body ────────────────────────────────────────────────

function ShiftDetailBody({ shift }) {
  const [challans, setChallans] = useState([]);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    api.get(`/api/officer/shifts/${shift.shift_id}/challans`)
      .then(r => setChallans(r.data?.data?.challans ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [shift.shift_id]);

  const anomalyCount = challans.filter(c => c.anomaly_flags).length;

  return (
    <div>
      {/* Shift summary fields */}
      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', fontSize: 13, marginBottom: 16 }}>
        {[
          ['START',    fmtDateTime(shift.shift_start)],
          ['END',      shift.shift_end ? fmtDateTime(shift.shift_end) : '—'],
          ['DURATION', fmtDuration(shift.duration_minutes)],
          ['BEAT AREA', shift.beat_area || '—'],
          ['STATUS',   null],
        ].map(([label, val]) => (
          <div key={label}>
            <div style={{ fontSize: 10, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 3 }}>{label}</div>
            {label === 'STATUS'
              ? <Badge status={shift.status === 'active' ? 'active' : 'paid'} label={shift.status} />
              : <strong>{val}</strong>
            }
          </div>
        ))}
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
        <div style={{ color: 'var(--text3)', fontSize: 13, padding: '12px 0' }}>Loading challans…</div>
      ) : challans.length === 0 ? (
        <div style={{ color: 'var(--text3)', fontSize: 13 }}>No challans issued during this shift.</div>
      ) : (
        <div className="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Vehicle</th>
                <th>Violation</th>
                <th>Fine</th>
                <th>Status</th>
                <th>Flags</th>
              </tr>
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
                      ? <span style={{ color: 'var(--red)', fontSize: 11, fontWeight: 600 }}>⚠️ {c.anomaly_flags}</span>
                      : <span style={{ color: 'var(--green)', fontSize: 11 }}>✓ Clean</span>}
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

// ── Main page ──────────────────────────────────────────────────────────────

export default function OfficerShifts() {
  useAuth(); // ensures auth context available
  const showToast   = useToast();
  const confirm     = useConfirm();
  const { openModal } = useModal();

  const [currentShift, setCurrentShift] = useState(undefined); // undefined = first load
  const [shifts,       setShifts]       = useState([]);
  const [anomalies,    setAnomalies]    = useState([]);
  const [pageLoading,  setPageLoading]  = useState(true);
  const [ending,       setEnding]       = useState(false);
  const [starting,     setStarting]     = useState(false);
  const [tick,         setTick]         = useState(0); // drives live counter re-renders

  // 1-second ticker — only while a shift is active
  useEffect(() => {
    if (!currentShift) return;
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, [currentShift?.shift_id]);

  const loadAll = useCallback(async () => {
    try {
      const [activeRes, shiftsRes, anomaliesRes] = await Promise.all([
        api.get('/api/officer/shift/active'),
        api.get('/api/officer/shifts'),
        api.get('/api/officer/anomalies'),
      ]);
      setCurrentShift(activeRes.data?.data?.shift ?? null);
      setShifts(shiftsRes.data?.data?.shifts ?? []);
      setAnomalies(anomaliesRes.data?.data?.anomalies ?? []);
    } catch {
      setCurrentShift(null);
    } finally {
      setPageLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  async function handleEndShift() {
    const ok = await confirm({
      title:    'End Shift?',
      message:  'Are you sure you want to end your current shift?',
      okLabel:  'End Shift',
      okClass:  'btn btn-dan btn-sm',
    });
    if (!ok) return;

    const shiftStart = currentShift.shift_start;
    setEnding(true);
    try {
      await api.put('/api/officer/shifts/end');
      const dur = elapsedLabel(shiftStart);
      setCurrentShift(null);
      await loadAll();
      showToast(`Shift ended — ${dur} on duty`, 'success');
    } catch (e) {
      showToast(e.response?.data?.message ?? 'Failed to end shift', 'error');
    }
    setEnding(false);
  }

  async function handleStartShift() {
    setStarting(true);
    try {
      const r = await api.post('/api/officer/shifts/start');
      await loadAll();
      showToast('Shift started', 'success');
      void r;
    } catch (e) {
      showToast(e.response?.data?.message ?? 'Failed to start shift', 'error');
    }
    setStarting(false);
  }

  function openShiftDetail(shift) {
    openModal({
      title: `Shift #${shift.shift_id} — ${fmtDate(shift.shift_start)}`,
      size:  'large',
      body:  <ShiftDetailBody shift={shift} />,
    });
  }

  // ── Loading skeleton ─────────────────────────────────────────────────────
  if (pageLoading) {
    return (
      <div>
        <div className="ph"><h1>🕐 Shifts</h1></div>
        <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Loading…</div>
      </div>
    );
  }

  // ── Derived values ───────────────────────────────────────────────────────
  const liveElapsed    = currentShift ? elapsedSince(currentShift.shift_start) : null;
  const totalShifts    = shifts.length;
  const completedCount = shifts.filter(s => s.status === 'completed').length;
  const totalChallans  = shifts.reduce((n, s) => n + Number(s.challan_count ?? 0), 0);
  const currentInList  = currentShift ? shifts.find(s => Number(s.shift_id) === Number(currentShift.shift_id)) : null;
  void tick; // consumed to trigger re-render for live counter

  return (
    <div>
      <div className="ph">
        <h1>🕐 Shifts</h1>
        <p>Manage your duty shifts and view history</p>
      </div>

      {/* ── SECTION 1: Current shift status ─────────────────── */}
      <div className="card" style={{ marginBottom: 20 }}>
        {/* Header row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: currentShift ? 18 : 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{
              display: 'inline-block', width: 12, height: 12, borderRadius: '50%', flexShrink: 0,
              background: currentShift ? 'var(--green)' : 'var(--text3)',
              animation: currentShift ? 'shiftPulse 1.6s ease-in-out infinite' : 'none',
            }} />
            <span style={{ fontWeight: 700, fontSize: 15 }}>
              {currentShift ? 'On Duty' : 'Off Duty'}
            </span>
            <Badge
              status={currentShift ? 'active' : 'inactive'}
              label={currentShift ? 'Active' : 'No Shift'}
            />
          </div>

          <div>
            {currentShift ? (
              <button
                className="btn btn-dan btn-sm"
                onClick={handleEndShift}
                disabled={ending}
              >
                {ending ? '⏳ Ending…' : '⏹ End Shift'}
              </button>
            ) : (
              <button
                className="btn btn-primary btn-sm"
                onClick={handleStartShift}
                disabled={starting}
              >
                {starting ? '⏳ Starting…' : '▶ Start Shift'}
              </button>
            )}
          </div>
        </div>

        {/* Active shift details */}
        {currentShift && (
          <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap', fontSize: 13 }}>
            {[
              ['Shift Started',      fmtDateTime(currentShift.shift_start)],
              ['Beat Area',          currentShift.beat_area || 'Not assigned'],
            ].map(([label, val]) => (
              <div key={label}>
                <div style={{ fontSize: 10, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 3 }}>{label}</div>
                <div style={{ fontWeight: 600 }}>{val}</div>
              </div>
            ))}
            <div>
              <div style={{ fontSize: 10, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 3 }}>Duration</div>
              <div style={{ fontWeight: 700, color: 'var(--green)', fontFamily: 'monospace', fontSize: 15, letterSpacing: '.02em' }}>
                {liveElapsed}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 3 }}>Challans This Shift</div>
              <div style={{ fontWeight: 700, fontSize: 18, color: 'var(--accent2)' }}>
                {Number(currentInList?.challan_count ?? 0)}
              </div>
            </div>
          </div>
        )}

        {/* Off duty message */}
        {!currentShift && (
          <div style={{ marginTop: 12, fontSize: 13, color: 'var(--text3)' }}>
            Your shift starts automatically on login. Click <strong>Start Shift</strong> above to begin one manually.
          </div>
        )}
      </div>

      {/* ── Summary stats ────────────────────────────────────── */}
      <div className="stats-grid" style={{ marginBottom: 20 }}>
        <StatCard icon="🕐" label="Total Shifts"         value={totalShifts} />
        <StatCard icon="✅" label="Completed Shifts"     value={completedCount} />
        <StatCard icon="🎫" label="Total Challans Issued" value={totalChallans} />
      </div>

      {/* ── SECTION 2: Shift history table ───────────────────── */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14 }}>Shift History</div>

        {shifts.length === 0 ? (
          <div className="empty">
            <div className="ei">🕐</div>
            <p>No shift history yet</p>
          </div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Shift #</th>
                  <th>Date</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Duration</th>
                  <th>Beat Area</th>
                  <th>Challans</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {shifts.map(s => (
                  <tr
                    key={s.shift_id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => openShiftDetail(s)}
                  >
                    <td style={{ fontWeight: 600, color: 'var(--accent2)' }}>#{s.shift_id}</td>
                    <td>{fmtDate(s.shift_start)}</td>
                    <td style={{ fontFamily: 'monospace' }}>{timePart(s.shift_start)}</td>
                    <td style={{ fontFamily: 'monospace' }}>
                      {s.shift_end
                        ? timePart(s.shift_end)
                        : <span style={{ color: 'var(--green)', fontWeight: 600 }}>Active</span>}
                    </td>
                    <td>{fmtDuration(s.duration_minutes)}</td>
                    <td style={{ color: 'var(--text2)' }}>{s.beat_area || '—'}</td>
                    <td style={{ fontWeight: 600, textAlign: 'center' }}>{Number(s.challan_count ?? 0)}</td>
                    <td>
                      <Badge
                        status={s.status === 'active' ? 'active' : 'paid'}
                        label={s.status}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── SECTION 3: Anomalies ─────────────────────────────── */}
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          ⚠️ Anomalies on Record
          {anomalies.length > 0 && (
            <span className="badge bu">{anomalies.length}</span>
          )}
        </div>

        {anomalies.length === 0 ? (
          <div className="alert-b alert-s">
            ✅ No anomalies on record — great work!
          </div>
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Challan #</th>
                  <th>Date</th>
                  <th>Vehicle</th>
                  <th>Location</th>
                  <th>Flags</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {anomalies.map(a => (
                  <tr key={a.challan_id}>
                    <td style={{ fontWeight: 600, color: 'var(--accent2)' }}>#{a.challan_id}</td>
                    <td>{fmtDate(a.challan_date)}</td>
                    <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{a.vehicle_number}</td>
                    <td style={{ color: 'var(--text2)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.location}
                    </td>
                    <td>
                      <span style={{ color: 'var(--red)', fontSize: 11, fontWeight: 600 }}>
                        ⚠️ {a.anomaly_flags}
                      </span>
                    </td>
                    <td><Badge status={a.status} label={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <style>{`
        @keyframes shiftPulse {
          0%   { box-shadow: 0 0 0 0   rgba(16,185,129,.75); }
          70%  { box-shadow: 0 0 0 8px rgba(16,185,129,0);   }
          100% { box-shadow: 0 0 0 0   rgba(16,185,129,0);   }
        }
      `}</style>
    </div>
  );
}
