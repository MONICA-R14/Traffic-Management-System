import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../../services/api';
import Autocomplete from '../../components/ui/Autocomplete';
import Badge from '../../components/ui/Badge';
import EvidenceUpload from '../../components/ui/EvidenceUpload';
import { useToast } from '../../components/ui/Toast';
import { fmtMoney, fmtDate } from '../../utils/format';

const STEPS = ['Vehicle ID', 'Violation Details', 'Review & Submit'];

const VEHICLE_TYPES = ['2-wheeler', '4-wheeler', 'commercial', 'heavy'];

async function reverseGeocode(lat, lon) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`,
    { headers: { 'User-Agent': 'TrafficOS/1.0' } }
  );
  if (!res.ok) throw new Error('Nominatim error');
  const data = await res.json();
  const a = data.address ?? {};
  const parts = [a.road, a.suburb ?? a.neighbourhood, a.city ?? a.town ?? a.village].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : (data.display_name ?? `${lat.toFixed(5)}, ${lon.toFixed(5)}`);
}

const SEVERITY_BADGE = { minor: 'pending', major: 'warning', critical: 'unpaid' };
const SEVERITY_LABEL = { minor: '⚡ Minor', major: '⚠️ Major', critical: '🔴 Critical' };

function multiplierFor(count) {
  if (count === 0) return 1.0;
  if (count <= 2) return 1.25;
  return 1.5;
}

function LocationMap({ defaultCenter, onPick, onClose }) {
  const containerRef = useRef(null);
  const mapRef       = useRef(null);
  const markerRef    = useRef(null);
  const onPickRef    = useRef(onPick);
  onPickRef.current  = onPick;

  useEffect(() => {
    if (!containerRef.current) return;

    const map = L.map(containerRef.current, { center: defaultCenter, zoom: 15 });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: '',
      html: '<div style="font-size:24px;transform:translate(-50%,-100%);filter:drop-shadow(0 2px 6px rgba(0,0,0,.7))">📍</div>',
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    map.on('click', async (e) => {
      const { lat, lng } = e.latlng;
      if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
      else markerRef.current = L.marker([lat, lng], { icon: pinIcon }).addTo(map);
      try {
        const addr = await reverseGeocode(lat, lng);
        onPickRef.current(addr);
      } catch {
        onPickRef.current(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      }
    });

    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; markerRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ marginTop: 8, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border)', position: 'relative' }}>
      <button
        onClick={onClose}
        style={{
          position: 'absolute', top: 8, right: 8, zIndex: 1000,
          background: 'rgba(0,0,0,.75)', border: '1px solid rgba(255,255,255,.15)',
          borderRadius: 6, padding: '3px 9px', cursor: 'pointer',
          color: '#fff', fontSize: 12,
        }}
      >
        ✕ Close
      </button>
      <div ref={containerRef} style={{ height: 280 }} />
      <div style={{
        position: 'absolute', bottom: 8, left: '50%', transform: 'translateX(-50%)',
        background: 'rgba(0,0,0,.7)', color: '#ccc', fontSize: 11,
        borderRadius: 4, padding: '3px 10px', zIndex: 1000,
        pointerEvents: 'none', whiteSpace: 'nowrap',
      }}>
        Click anywhere to drop a pin
      </div>
    </div>
  );
}

function WizardSteps({ step }) {
  return (
    <div className="wiz-steps">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done   = step > n;
        const active = step === n;
        return (
          <div key={n} className="wiz-step">
            <div className={`step-circle ${done ? 'done' : active ? 'active' : ''}`}>
              {done ? '✓' : n}
            </div>
            <div className="step-lbl">{label}</div>
          </div>
        );
      })}
    </div>
  );
}

export default function IssueChallan() {
  const navigate = useNavigate();
  const location = useLocation();
  const showToast = useToast();

  // --- step ---
  const [step, setStep] = useState(1);

  // --- step 1 ---
  const [plateInput, setPlateInput]     = useState(location.state?.plate ?? '');
  const [plate, setPlate]               = useState(location.state?.plate ?? '');
  const [searchItems, setSearchItems]   = useState([]);
  const [vehicleDetail, setVehicleDetail] = useState(null);
  const [isNewVehicle, setIsNewVehicle] = useState(false);
  const [vehicleType, setVehicleType]   = useState('4-wheeler');
  const [vehicleLoading, setVehicleLoading] = useState(false);
  const [showQr, setShowQr]             = useState(false);

  // --- step 2 ---
  const [violations, setViolations]     = useState([]);
  const [violationId, setViolationId]   = useState('');
  const [selectedViolation, setSelectedViolation] = useState(null);
  const [location_, setLocation_]       = useState('');
  const [gpsLoading, setGpsLoading]     = useState(false);
  const [mapOpen, setMapOpen]           = useState(false);
  const [lastLatLng, setLastLatLng]     = useState(null);
  const [notes, setNotes]               = useState('');
  const [evidence, setEvidence]         = useState([]);

  // --- submit ---
  const [submitting, setSubmitting]     = useState(false);
  const [challanResult, setChallanResult] = useState(null);
  const [submitError, setSubmitError]   = useState('');

  // Load violations on mount
  useEffect(() => {
    api.get('/api/officer/violations')
      .then(r => setViolations(r.data?.data?.violations ?? []))
      .catch(() => {});
  }, []);

  // Auto-fetch vehicle if pre-filled plate from navigation state
  useEffect(() => {
    if (location.state?.plate) {
      fetchVehicleDetail(location.state.plate);
    }
  }, []); // eslint-disable-line

  // Debounced plate search
  useEffect(() => {
    if (plateInput.trim().length < 2) { setSearchItems([]); return; }
    const t = setTimeout(() => {
      api.get(`/api/search?q=${encodeURIComponent(plateInput.trim())}`)
        .then(r => {
          const veh = r.data?.data?.vehicles ?? [];
          setSearchItems(veh.map(v => ({
            id: v.vehicle_number,
            label: v.vehicle_type,
            meta: v.jurisdiction_name ?? '',
            badges: v.status === 'stolen'
              ? [{ cls: 'ac-stolen', text: 'STOLEN' }]
              : v.has_pending_challans
                ? [{ cls: 'ac-badge bw', text: 'PENDING' }]
                : [{ cls: 'ac-ok', text: 'OK' }],
          })));
        })
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [plateInput]);

  async function fetchVehicleDetail(number) {
    const p = number.trim().toUpperCase();
    if (!p) return;
    setVehicleLoading(true);
    setVehicleDetail(null);
    setIsNewVehicle(false);
    try {
      const r = await api.get(`/api/officer/vehicle/${encodeURIComponent(p)}`);
      setVehicleDetail(r.data?.data?.vehicle ?? null);
      setIsNewVehicle(false);
    } catch (e) {
      if (e.response?.status === 404) setIsNewVehicle(true);
    }
    setVehicleLoading(false);
  }

  function handleVehicleSelect(item) {
    setPlate(item.id);
    setPlateInput('');
    setSearchItems([]);
    fetchVehicleDetail(item.id);
  }

  function handleManualSearch() {
    const p = plateInput.trim().toUpperCase() || plate;
    if (!p) return;
    setPlate(p);
    setPlateInput('');
    fetchVehicleDetail(p);
  }

  async function handleQrScan() {
    setShowQr(true);
    await new Promise(r => setTimeout(r, 1600));
    try {
      const r = await api.get('/api/search?q=TN');
      const veh = r.data?.data?.vehicles ?? [];
      if (veh.length > 0) {
        const pick = veh[Math.floor(Math.random() * veh.length)];
        setPlate(pick.vehicle_number);
        setPlateInput('');
        fetchVehicleDetail(pick.vehicle_number);
      }
    } catch {}
    setShowQr(false);
  }

  function handleViolationChange(id) {
    setViolationId(id);
    setSelectedViolation(violations.find(v => String(v.violation_id) === id) ?? null);
  }

  function handleGps() {
    if (!navigator.geolocation) {
      showToast('Geolocation not supported by this browser', 'error');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lon } = pos.coords;
        setLastLatLng([lat, lon]);
        try {
          const addr = await reverseGeocode(lat, lon);
          setLocation_(addr);
        } catch {
          showToast('Could not resolve address — please enter manually', 'warning');
        }
        setGpsLoading(false);
      },
      () => {
        showToast('Location access denied — please enter manually or use map', 'error');
        setGpsLoading(false);
      },
      { timeout: 10000 }
    );
  }

  // Fine preview
  const offenseCount  = vehicleDetail ? Number(vehicleDetail.total_challans_count ?? 0) : 0;
  const multiplier    = multiplierFor(offenseCount);
  const baseFine      = selectedViolation ? Number(selectedViolation.base_fine) : 0;
  const previewFine   = Math.round(baseFine * multiplier);

  // Due date estimate
  const dueDays = selectedViolation?.severity === 'critical' ? 3
    : selectedViolation?.severity === 'major' ? 14 : 7;

  // Step 1 complete check
  const step1Ready = plate.trim() && (vehicleDetail || isNewVehicle);
  // Step 2 complete check
  const step2Ready = violationId && location_.trim();

  async function handleSubmit() {
    setSubmitting(true);
    setSubmitError('');
    try {
      const body = {
        vehicle_number: plate.trim().toUpperCase(),
        violation_id: Number(violationId),
        location: location_.trim(),
        notes: notes.trim() || null,
        ...(isNewVehicle && { vehicle_type: vehicleType }),
      };
      const r = await api.post('/api/officer/challans', body);
      setChallanResult(r.data?.data?.challan ?? null);
      showToast('Challan issued successfully!', 'success');
    } catch (e) {
      setSubmitError(e.response?.data?.message ?? 'Failed to issue challan');
    }
    setSubmitting(false);
  }

  function handleReset() {
    setStep(1);
    setPlateInput(''); setPlate(''); setSearchItems([]);
    setVehicleDetail(null); setIsNewVehicle(false); setVehicleType('4-wheeler');
    setViolationId(''); setSelectedViolation(null);
    setLocation_(''); setGpsLoading(false); setMapOpen(false); setLastLatLng(null);
    setNotes(''); setEvidence([]);
    setChallanResult(null); setSubmitError('');
  }

  // ── Success screen ──────────────────────────────────────────
  if (challanResult) {
    return (
      <div>
        <div className="ph"><h1>➕ Issue Challan</h1></div>
        <div className="card" style={{ textAlign: 'center', padding: 48 }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--green)', marginBottom: 8 }}>
            Challan Issued
          </h2>
          <div style={{ fontSize: 32, fontWeight: 700, color: 'var(--accent2)', marginBottom: 4 }}>
            #{challanResult.challan_id}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 24 }}>
            {plate} • Fine: {fmtMoney(challanResult.fine_amount)}
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={handleReset}>➕ Issue Another</button>
            <button className="btn btn-sec"     onClick={() => navigate('/officer/challans')}>
              📋 View My Challans
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="ph">
        <h1>➕ Issue Challan</h1>
        <p>Record a traffic violation in 3 steps</p>
      </div>

      <div className="card">
        <WizardSteps step={step} />

        {/* ── STEP 1: Vehicle Identification ──────────────────── */}
        {step === 1 && (
          <div>
            <div style={{ marginBottom: 16 }}>
              <label className="fgm" style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: '.04em', marginBottom: 4 }}>
                Vehicle Number
              </label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <Autocomplete
                    items={searchItems}
                    value={plateInput}
                    onChange={v => { setPlateInput(v.toUpperCase()); setVehicleDetail(null); setIsNewVehicle(false); }}
                    onSelect={handleVehicleSelect}
                    placeholder="Type plate e.g. TN10AB…"
                    emptyText="No vehicles found"
                  />
                </div>
                <button className="btn btn-primary btn-sm" onClick={handleManualSearch} disabled={vehicleLoading || (!plateInput.trim() && !plate.trim())}>
                  {vehicleLoading ? '…' : '🔍 Search'}
                </button>
                <button className="btn btn-sec btn-sm" onClick={handleQrScan} disabled={showQr}>
                  📷 QR
                </button>
              </div>
              {plate && !vehicleLoading && (
                <div style={{ marginTop: 6, fontSize: 12, color: 'var(--text2)' }}>
                  Searching: <strong style={{ color: 'var(--accent2)' }}>{plate}</strong>
                  <button
                    style={{ marginLeft: 8, fontSize: 11, background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer' }}
                    onClick={() => { setPlate(''); setPlateInput(''); setVehicleDetail(null); setIsNewVehicle(false); }}
                  >
                    ✕ Clear
                  </button>
                </div>
              )}
            </div>

            {vehicleLoading && (
              <div style={{ color: 'var(--text3)', fontSize: 13, padding: '12px 0' }}>Fetching vehicle details…</div>
            )}

            {/* Vehicle found card */}
            {vehicleDetail && !vehicleLoading && (
              <div className="card" style={{ marginBottom: 12, background: 'var(--bg3)' }}>
                {vehicleDetail.status === 'stolen' && (
                  <div className="alert-b alert-d" style={{ marginBottom: 12 }}>
                    🚨 STOLEN VEHICLE — Report to control room immediately
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                  <div>
                    <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: 1 }}>{vehicleDetail.vehicle_number}</div>
                    <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>
                      {vehicleDetail.vehicle_type}
                      {vehicleDetail.jurisdiction_name ? ` • Zone: ${vehicleDetail.jurisdiction_name}` : ''}
                    </div>
                  </div>
                  <Badge status={vehicleDetail.status === 'claimed' ? 'active' : vehicleDetail.status === 'stolen' ? 'stolen' : 'unclaimed'}
                         label={vehicleDetail.status} />
                </div>

                {vehicleDetail.owner_name && (
                  <div style={{ fontSize: 13, marginBottom: 8 }}>
                    <span style={{ color: 'var(--text2)' }}>Owner: </span>
                    <strong>{vehicleDetail.owner_name}</strong>
                    {vehicleDetail.owner_phone && <span style={{ color: 'var(--text3)', marginLeft: 8, fontSize: 12 }}>{vehicleDetail.owner_phone}</span>}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 20, fontSize: 12, color: 'var(--text2)' }}>
                  <span>Pending: <strong className="ty">{vehicleDetail.pending_challans_count}</strong></span>
                  <span>Total history: <strong>{vehicleDetail.total_challans_count}</strong></span>
                  {vehicleDetail.chassis_number && <span>Chassis: <strong>{vehicleDetail.chassis_number}</strong></span>}
                </div>

                {Number(vehicleDetail.pending_challans_count) > 0 && (
                  <div className="alert-b alert-w" style={{ marginTop: 10 }}>
                    ⚠️ This vehicle has {vehicleDetail.pending_challans_count} outstanding challan(s)
                  </div>
                )}
              </div>
            )}

            {/* Vehicle not found */}
            {isNewVehicle && !vehicleLoading && (
              <div>
                <div className="alert-b alert-s" style={{ marginBottom: 12 }}>
                  ℹ️ Vehicle <strong>{plate}</strong> not in registry — will be auto-created on submission
                </div>
                <div className="fgm">
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: '.04em', marginBottom: 4 }}>
                    Vehicle Type <span style={{ color: 'var(--red)' }}>*</span>
                  </label>
                  <select
                    value={vehicleType}
                    onChange={e => setVehicleType(e.target.value)}
                    style={{ width: '100%', padding: '8px 11px', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontSize: 13 }}
                  >
                    {VEHICLE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
            )}

            <div style={{ marginTop: 20 }}>
              <button
                className="btn btn-primary"
                disabled={!step1Ready}
                onClick={() => setStep(2)}
              >
                Next: Violation Details →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 2: Violation Details ───────────────────────── */}
        {step === 2 && (
          <div>
            {/* Violation select */}
            <div className="fgm" style={{ marginBottom: 13 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: '.04em', marginBottom: 4 }}>
                Violation Type <span style={{ color: 'var(--red)' }}>*</span>
              </label>
              <select
                value={violationId}
                onChange={e => handleViolationChange(e.target.value)}
                style={{ width: '100%', padding: '8px 11px', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontSize: 13 }}
              >
                <option value="">— Select violation —</option>
                {violations.map(v => (
                  <option key={v.violation_id} value={v.violation_id}>
                    [{v.violation_code}] {v.violation_name} — ₹{Number(v.base_fine).toLocaleString('en-IN')}
                  </option>
                ))}
              </select>
            </div>

            {/* Violation info + fine preview */}
            {selectedViolation && (
              <div className="card" style={{ marginBottom: 13, background: 'var(--bg3)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <span style={{ fontWeight: 600, fontSize: 13 }}>{selectedViolation.violation_name}</span>
                  <Badge status={SEVERITY_BADGE[selectedViolation.severity] ?? 'neutral'}
                         label={SEVERITY_LABEL[selectedViolation.severity] ?? selectedViolation.severity} />
                </div>

                {offenseCount > 0 && (
                  <div className="alert-b alert-w" style={{ marginBottom: 10 }}>
                    ⚠️ Repeat offender — {offenseCount} prior offense(s). Fine multiplier: <strong>{multiplier}×</strong>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 20, fontSize: 13 }}>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>Base Fine</div>
                    <div style={{ fontWeight: 600 }}>{fmtMoney(baseFine)}</div>
                  </div>
                  {multiplier > 1 && (
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>Multiplier</div>
                      <div style={{ fontWeight: 600, color: 'var(--yellow)' }}>{multiplier}×</div>
                    </div>
                  )}
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>Est. Fine</div>
                    <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--yellow)' }}>{fmtMoney(previewFine)}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>Due In</div>
                    <div style={{ fontWeight: 600 }}>{dueDays} days</div>
                  </div>
                </div>
                {multiplier > 1 && (
                  <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 6 }}>
                    * Jurisdiction override may adjust this amount at submission
                  </div>
                )}
              </div>
            )}

            {/* Location — Method 1: GPS, Method 2: Map, Method 3: Manual text */}
            <div className="fgm" style={{ marginBottom: 13 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: '.04em', marginBottom: 4 }}>
                Location <span style={{ color: 'var(--red)' }}>*</span>
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  value={location_}
                  onChange={e => setLocation_(e.target.value)}
                  placeholder="e.g. NH-44, Tambaram Bypass"
                  style={{ flex: 1, padding: '8px 11px', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontSize: 13 }}
                />
                <button
                  className="btn btn-sec btn-sm"
                  onClick={handleGps}
                  disabled={gpsLoading}
                  title="Use device GPS"
                  style={{ minWidth: 68 }}
                >
                  {gpsLoading ? '⏳' : '📍 GPS'}
                </button>
                <button
                  className={`btn btn-sm ${mapOpen ? 'btn-primary' : 'btn-sec'}`}
                  onClick={() => setMapOpen(o => !o)}
                  title="Pick location on map"
                >
                  🗺️ Map
                </button>
              </div>
              {mapOpen && (
                <LocationMap
                  defaultCenter={lastLatLng ?? [13.0827, 80.2707]}
                  onPick={(addr) => { setLocation_(addr); setMapOpen(false); }}
                  onClose={() => setMapOpen(false)}
                />
              )}
            </div>

            {/* Notes */}
            <div className="fgm" style={{ marginBottom: 13 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: '.04em', marginBottom: 4 }}>
                Notes (optional)
              </label>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Additional details about the violation…"
                style={{ width: '100%', padding: '8px 11px', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontSize: 13, resize: 'vertical', minHeight: 70 }}
              />
            </div>

            {/* Evidence */}
            <div className="fgm" style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: '.04em', marginBottom: 4 }}>
                Evidence Photos
              </label>
              <EvidenceUpload onFiles={files => setEvidence(files)} />
              {evidence.length > 0 && (
                <div style={{ marginTop: 8, fontSize: 12, color: 'var(--green)' }}>
                  ✓ {evidence.length} file(s) attached
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-sec" onClick={() => setStep(1)}>← Back</button>
              <button
                className="btn btn-primary"
                disabled={!step2Ready}
                onClick={() => setStep(3)}
              >
                Next: Review →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Review & Submit ──────────────────────────── */}
        {step === 3 && (
          <div>
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '.04em' }}>
                Summary
              </div>

              <div className="card" style={{ background: 'var(--bg3)', marginBottom: 12 }}>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>VEHICLE</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontWeight: 700, fontSize: 16 }}>{plate}</span>
                    {vehicleDetail && (
                      <span style={{ fontSize: 12, color: 'var(--text2)', marginLeft: 8 }}>{vehicleDetail.vehicle_type}</span>
                    )}
                    {isNewVehicle && (
                      <span style={{ fontSize: 12, color: 'var(--text2)', marginLeft: 8 }}>{vehicleType} · New registration</span>
                    )}
                  </div>
                  {vehicleDetail && (
                    <Badge status={vehicleDetail.status === 'claimed' ? 'active' : 'unclaimed'} label={vehicleDetail.status} />
                  )}
                </div>
                {vehicleDetail?.owner_name && (
                  <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>Owner: {vehicleDetail.owner_name}</div>
                )}
              </div>

              <div className="card" style={{ background: 'var(--bg3)', marginBottom: 12 }}>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>VIOLATION</div>
                <div style={{ fontWeight: 600 }}>{selectedViolation?.violation_name}</div>
                <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>{location_}</div>
                {notes && <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 4 }}>Notes: {notes}</div>}
              </div>

              {/* Fine breakdown */}
              <div className="card" style={{ background: 'var(--bg3)', marginBottom: 12 }}>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 10 }}>FINE BREAKDOWN</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text2)' }}>Base violation fine</span>
                    <span>{fmtMoney(baseFine)}</span>
                  </div>
                  {multiplier > 1 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--yellow)' }}>Repeat offense ×{multiplier} ({offenseCount} prior)</span>
                      <span className="ty">+{fmtMoney(previewFine - baseFine)}</span>
                    </div>
                  )}
                  <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '2px 0' }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                    <span>Estimated total</span>
                    <span className="ty" style={{ fontSize: 16 }}>{fmtMoney(previewFine)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text3)', fontSize: 12 }}>
                    <span>Late fee (at due date)</span>
                    <span>+10%/day after {dueDays}d</span>
                  </div>
                </div>
              </div>

              {evidence.length > 0 && (
                <div style={{ fontSize: 12, color: 'var(--green)', marginBottom: 12 }}>
                  📎 {evidence.length} evidence photo(s) attached
                </div>
              )}
            </div>

            {submitError && (
              <div className="alert-b alert-d" style={{ marginBottom: 12 }}>{submitError}</div>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-sec" onClick={() => setStep(2)}>← Back</button>
              <button
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={submitting}
                style={{ minWidth: 160 }}
              >
                {submitting ? '⏳ Issuing…' : '✅ Issue Challan'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* QR scan overlay */}
      {showQr && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.9)',
          zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{
            background: 'var(--bg2)', border: '1px solid var(--border)',
            borderRadius: 16, padding: 32, textAlign: 'center',
          }}>
            <div style={{ marginBottom: 12, fontSize: 13, color: 'var(--text2)' }}>Point camera at vehicle QR code</div>
            <div style={{
              width: 200, height: 200, border: '2px solid var(--accent)',
              borderRadius: 8, position: 'relative', overflow: 'hidden',
              margin: '0 auto 16px', background: 'rgba(5,13,26,0.8)',
            }}>
              {/* Corner marks */}
              {[['0','0'], ['0','auto'], ['auto','0'], ['auto','auto']].map(([t,b], i) => (
                <div key={i} style={{
                  position: 'absolute', width: 16, height: 16,
                  top: t !== 'auto' ? 4 : undefined, bottom: b !== 'auto' ? 4 : undefined,
                  left: i < 2 ? 4 : undefined, right: i >= 2 ? 4 : undefined,
                  borderTop: (i === 0 || i === 2) ? '2px solid var(--accent)' : 'none',
                  borderBottom: (i === 1 || i === 3) ? '2px solid var(--accent)' : 'none',
                  borderLeft: (i === 0 || i === 1) ? '2px solid var(--accent)' : 'none',
                  borderRight: (i === 2 || i === 3) ? '2px solid var(--accent)' : 'none',
                }} />
              ))}
              <div style={{
                position: 'absolute', left: 0, right: 0, height: 2,
                background: 'linear-gradient(90deg, transparent, var(--accent), transparent)',
                animation: 'scanLine 1.2s ease-in-out infinite',
              }} />
              <div style={{
                position: 'absolute', inset: 0, display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                fontSize: 32, opacity: 0.2,
              }}>
                🚗
              </div>
            </div>
            <p style={{ color: 'var(--text3)', fontSize: 12, marginBottom: 16 }}>Scanning…</p>
            <button className="btn btn-sec btn-sm" onClick={() => setShowQr(false)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
