import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Autocomplete from '../../components/ui/Autocomplete';
import Badge from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';
import { fmtMoney, fmtDate } from '../../utils/format';

export default function VehicleLookup() {
  const navigate = useNavigate();
  const showToast = useToast();

  const [queryInput, setQueryInput] = useState('');
  const [searchItems, setSearchItems] = useState([]);
  const [vehicleDetail, setVehicleDetail] = useState(null);
  const [challans, setChallans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Debounced autocomplete search
  useEffect(() => {
    if (queryInput.trim().length < 2) { setSearchItems([]); return; }
    const t = setTimeout(() => {
      api.get(`/api/search?q=${encodeURIComponent(queryInput.trim())}`)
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
  }, [queryInput]);

  const fetchDetail = useCallback(async (number) => {
    const p = number.trim().toUpperCase();
    if (!p) return;
    setLoading(true);
    setError('');
    setVehicleDetail(null);
    setChallans([]);
    try {
      const r = await api.get(`/api/officer/vehicle/${encodeURIComponent(p)}`);
      setVehicleDetail(r.data?.data?.vehicle ?? null);
      setChallans(r.data?.data?.challans ?? []);
    } catch (e) {
      if (e.response?.status === 404) {
        setError(`Vehicle "${p}" not found in registry`);
      } else {
        setError('Failed to load vehicle details');
        showToast('Failed to load vehicle details', 'error');
      }
    }
    setLoading(false);
  }, [showToast]);

  function handleSelect(item) {
    setQueryInput('');
    setSearchItems([]);
    fetchDetail(item.id);
  }

  function handleSearch() {
    const p = queryInput.trim().toUpperCase();
    if (!p) return;
    setQueryInput('');
    fetchDetail(p);
  }

  const statusBadge = (status) => {
    if (status === 'claimed') return { status: 'active', label: 'Claimed' };
    if (status === 'stolen') return { status: 'stolen', label: 'STOLEN' };
    return { status: 'unclaimed', label: status ?? 'Unregistered' };
  };

  return (
    <div>
      <div className="ph">
        <h1>🔍 Vehicle Lookup</h1>
        <p>Search any vehicle by plate number for full history</p>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-hd" style={{ marginBottom: 12 }}>
          <span className="card-title">Search Vehicle</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ flex: 1 }}>
            <Autocomplete
              items={searchItems}
              value={queryInput}
              onChange={v => setQueryInput(v.toUpperCase())}
              onSelect={handleSelect}
              placeholder="Enter plate number e.g. TN10AB1234"
              emptyText="No vehicles found"
            />
          </div>
          <button
            className="btn btn-primary"
            onClick={handleSearch}
            disabled={loading || !queryInput.trim()}
          >
            {loading ? '…' : '🔍 Lookup'}
          </button>
        </div>
      </div>

      {loading && (
        <div style={{ color: 'var(--text3)', fontSize: 13, padding: '12px 0' }}>Fetching vehicle info…</div>
      )}

      {error && !loading && (
        <div className="card">
          <div className="alert-b alert-w">{error}</div>
        </div>
      )}

      {vehicleDetail && !loading && (
        <>
          {/* Vehicle detail card */}
          <div className="card" style={{ marginBottom: 16 }}>
            {vehicleDetail.status === 'stolen' && (
              <div className="alert-b alert-d" style={{ marginBottom: 14 }}>
                🚨 STOLEN VEHICLE — This vehicle has been reported stolen. Contact control room immediately.
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: 1.5, marginBottom: 4 }}>
                  {vehicleDetail.vehicle_number}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text2)' }}>
                  {vehicleDetail.vehicle_type}
                  {vehicleDetail.jurisdiction_name ? ` · Zone: ${vehicleDetail.jurisdiction_name}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                {(() => { const b = statusBadge(vehicleDetail.status); return <Badge status={b.status} label={b.label} />; })()}
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => navigate('/officer/issue-challan', { state: { plate: vehicleDetail.vehicle_number } })}
                >
                  ➕ Issue Challan
                </button>
              </div>
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '12px 0' }} />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px 20px', fontSize: 13 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>OWNER</div>
                <div style={{ fontWeight: 600 }}>{vehicleDetail.owner_name ?? 'Unregistered'}</div>
                {vehicleDetail.owner_phone && (
                  <div style={{ fontSize: 11, color: 'var(--text2)' }}>📞 {vehicleDetail.owner_phone}</div>
                )}
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>PENDING CHALLANS</div>
                <div style={{ fontWeight: 700, fontSize: 18, color: Number(vehicleDetail.pending_challans_count) > 0 ? 'var(--yellow)' : 'var(--green)' }}>
                  {vehicleDetail.pending_challans_count}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>TOTAL HISTORY</div>
                <div style={{ fontWeight: 700, fontSize: 18 }}>{vehicleDetail.total_challans_count}</div>
              </div>
              {vehicleDetail.chassis_number && (
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>CHASSIS</div>
                  <div style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: 12 }}>{vehicleDetail.chassis_number}</div>
                </div>
              )}
            </div>

            {Number(vehicleDetail.pending_challans_count) > 0 && (
              <div className="alert-b alert-w" style={{ marginTop: 14 }}>
                ⚠️ {vehicleDetail.pending_challans_count} unpaid/disputed challan(s) outstanding
              </div>
            )}
          </div>

          {/* Challan history */}
          <div className="card">
            <div className="card-hd" style={{ marginBottom: 12 }}>
              <span className="card-title">📋 Challan History</span>
              <span style={{ fontSize: 12, color: 'var(--text2)' }}>{challans.length} record(s)</span>
            </div>

            {challans.length === 0 ? (
              <div className="empty">
                <div className="ei">📭</div>
                <p>No challan history for this vehicle</p>
              </div>
            ) : (
              <div className="tbl-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#ID</th>
                      <th>Violation</th>
                      <th>Date</th>
                      <th>Location</th>
                      <th>Fine</th>
                      <th>Severity</th>
                      <th>Status</th>
                      <th>Officer</th>
                    </tr>
                  </thead>
                  <tbody>
                    {challans.map(c => (
                      <tr key={c.challan_id}>
                        <td className="tb">#{c.challan_id}</td>
                        <td style={{ fontSize: 12 }}>{c.violation_name}</td>
                        <td style={{ fontSize: 12, color: 'var(--text2)' }}>{fmtDate(c.challan_date)}</td>
                        <td style={{ fontSize: 11, color: 'var(--text2)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {c.location ?? '—'}
                        </td>
                        <td className="ty" style={{ fontWeight: 600 }}>{fmtMoney(c.fine_amount)}</td>
                        <td>
                          <Badge
                            status={c.severity === 'critical' ? 'unpaid' : c.severity === 'major' ? 'warning' : 'pending'}
                            label={c.severity}
                          />
                        </td>
                        <td><Badge status={c.status} /></td>
                        <td style={{ fontSize: 11, color: 'var(--text2)' }}>
                          {c.officer_name}
                          {c.badge_number ? <span style={{ color: 'var(--text3)', marginLeft: 4 }}>[{c.badge_number}]</span> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
