import React, { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../../services/api';
import { fmtMoney, fmtDate } from '../../utils/format';

const today = new Date();
today.setHours(0, 0, 0, 0);

function isOverdue(c) {
  return new Date(c.due_date) < today;
}

function luhn(num) {
  let s = 0, alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let d = parseInt(num[i], 10);
    if (alt) { d *= 2; if (d > 9) d -= 9; }
    s += d; alt = !alt;
  }
  return s % 10 === 0;
}

function formatCardNumber(raw) {
  return raw.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
}

function PaymentModal({ challans, total, onClose, onSuccess }) {
  const [card, setCard] = useState({ number: '', expiry: '', cvv: '', name: '' });
  const [errors, setErrors] = useState({});
  const [paying, setPaying] = useState(false);
  const [progress, setProgress] = useState(0);

  function setC(key, val) { setCard(p => ({ ...p, [key]: val })); setErrors(p => ({ ...p, [key]: '' })); }

  function validate() {
    const e = {};
    const rawNum = card.number.replace(/\s/g, '');
    if (rawNum.length !== 16 || !luhn(rawNum)) e.number = 'Invalid card number';
    if (!/^\d{2}\/\d{2}$/.test(card.expiry)) e.expiry = 'Invalid expiry (MM/YY)';
    if (!/^\d{3,4}$/.test(card.cvv)) e.cvv = 'Invalid CVV';
    if (!card.name.trim()) e.name = 'Cardholder name required';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function pay() {
    if (!validate()) return;
    setPaying(true);
    const results = [];
    for (let i = 0; i < challans.length; i++) {
      const c = challans[i];
      try {
        const r = await api.post(`/api/user/challans/${c.challan_id}/pay`, { payment_mode: 'card' });
        results.push({ challan_id: c.challan_id, transaction_ref: r.data?.data?.transaction_ref, payment_id: r.data?.data?.payment_id, ok: true });
      } catch (ex) {
        results.push({ challan_id: c.challan_id, error: ex.response?.data?.message ?? 'Failed', ok: false });
      }
      setProgress(i + 1);
    }
    setPaying(false);
    onSuccess(results);
  }

  function handleExpiryChange(val) {
    let v = val.replace(/\D/g, '').slice(0, 4);
    if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2);
    setC('expiry', v);
  }

  return (
    <div className="modal-ov" onClick={!paying ? onClose : undefined}>
      <div className="modal" style={{ maxWidth: 460 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <span className="modal-title">💳 Confirm Payment</span>
          {!paying && <button className="modal-cls" onClick={onClose}>✕</button>}
        </div>
        <div className="modal-bd">
          <div style={{
            background: 'var(--bg3)', borderRadius: 10, padding: '12px 14px',
            marginBottom: 14, display: 'flex', justifyContent: 'space-between',
          }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text3)' }}>Paying for {challans.length} challan{challans.length !== 1 ? 's' : ''}</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--tc)' }}>Total: {fmtMoney(total)}</div>
            </div>
            {paying && (
              <div style={{ fontSize: 13, color: 'var(--text2)', alignSelf: 'center' }}>
                Processing {progress}/{challans.length}…
              </div>
            )}
          </div>

          <div className="form-g">
            <label className="lbl">Card Number</label>
            <input
              className={`inp${errors.number ? ' inp-err' : ''}`}
              placeholder="1234 5678 9012 3456"
              value={card.number}
              onChange={e => setC('number', formatCardNumber(e.target.value))}
              maxLength={19}
              style={{ fontFamily: 'monospace', letterSpacing: 1 }}
            />
            {errors.number && <div className="field-err">{errors.number}</div>}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
            <div className="form-g">
              <label className="lbl">Expiry (MM/YY)</label>
              <input className={`inp${errors.expiry ? ' inp-err' : ''}`} placeholder="MM/YY" value={card.expiry}
                onChange={e => handleExpiryChange(e.target.value)} maxLength={5} />
              {errors.expiry && <div className="field-err">{errors.expiry}</div>}
            </div>
            <div className="form-g">
              <label className="lbl">CVV</label>
              <input className={`inp${errors.cvv ? ' inp-err' : ''}`} placeholder="123" value={card.cvv}
                onChange={e => setC('cvv', e.target.value.replace(/\D/g, '').slice(0, 4))} maxLength={4} />
              {errors.cvv && <div className="field-err">{errors.cvv}</div>}
            </div>
          </div>
          <div className="form-g" style={{ marginTop: 10 }}>
            <label className="lbl">Cardholder Name</label>
            <input className={`inp${errors.name ? ' inp-err' : ''}`} placeholder="JOHN DOE"
              value={card.name} onChange={e => setC('name', e.target.value.toUpperCase())} />
            {errors.name && <div className="field-err">{errors.name}</div>}
          </div>
          <p style={{ fontSize: 11, color: 'var(--text3)', marginTop: 10 }}>
            🔒 Your card details are not stored. This is a simulated payment.
          </p>
        </div>
        <div className="modal-ft">
          <button className="btn btn-sec" onClick={onClose} disabled={paying}>Cancel</button>
          <button className="btn btn-suc" onClick={pay} disabled={paying}>
            {paying ? `Processing…` : `Pay ${fmtMoney(total)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function SuccessScreen({ results, onReset }) {
  const ok     = results.filter(r => r.ok);
  const failed = results.filter(r => !r.ok);

  const [downloading, setDownloading] = useState(new Set());
  const [dlAll, setDlAll]             = useState(false);
  const [dlError, setDlError]         = useState('');

  async function downloadReceipt(payment_id, transaction_ref) {
    setDownloading(prev => new Set([...prev, payment_id]));
    setDlError('');
    try {
      const resp = await api.get(`/api/user/payments/${payment_id}/receipt`, { responseType: 'blob' });
      const url = URL.createObjectURL(resp.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipt_${transaction_ref}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setDlError('Receipt not available yet — try again in a moment.');
    } finally {
      setDownloading(prev => { const n = new Set(prev); n.delete(payment_id); return n; });
    }
  }

  async function downloadAll() {
    setDlAll(true);
    setDlError('');
    for (const r of ok) {
      if (!r.payment_id) continue;
      await downloadReceipt(r.payment_id, r.transaction_ref);
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    setDlAll(false);
  }

  return (
    <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center', padding: 32 }}>
      <div style={{ fontSize: 56, marginBottom: 12 }}>🎉</div>
      <h2 style={{ marginBottom: 4 }}>Payment Complete</h2>
      <p style={{ color: 'var(--text2)', marginBottom: 16 }}>
        {ok.length} of {results.length} payment{results.length !== 1 ? 's' : ''} successful
      </p>

      {ok.length >= 2 && (
        <button
          className="btn btn-sec btn-sm"
          style={{ marginBottom: 12 }}
          onClick={downloadAll}
          disabled={dlAll || downloading.size > 0}
        >
          {dlAll ? '⏳ Downloading…' : '⬇ Download All Receipts'}
        </button>
      )}

      {dlError && (
        <div className="alert-b alert-d" style={{ marginBottom: 10, textAlign: 'left' }}>
          {dlError}
        </div>
      )}

      {ok.map(r => (
        <div key={r.challan_id} style={{
          background: 'var(--bg3)', borderRadius: 8, padding: '10px 14px',
          marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left',
        }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--tc)' }}>Challan #{r.challan_id}</div>
            <div style={{ fontSize: 11, color: 'var(--text3)', fontFamily: 'monospace' }}>{r.transaction_ref}</div>
          </div>
          {r.payment_id ? (
            <button
              className="btn btn-sec btn-sm"
              disabled={downloading.has(r.payment_id) || dlAll}
              onClick={() => downloadReceipt(r.payment_id, r.transaction_ref)}
            >
              {downloading.has(r.payment_id) ? '⏳' : '🧾 Receipt'}
            </button>
          ) : (
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>—</span>
          )}
        </div>
      ))}

      {failed.map(r => (
        <div key={r.challan_id} style={{
          background: 'rgba(239,68,68,0.08)', borderRadius: 8, padding: '10px 14px',
          marginBottom: 8, textAlign: 'left', border: '1px solid rgba(239,68,68,0.3)',
        }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#f87171' }}>Challan #{r.challan_id} — Failed</div>
          <div style={{ fontSize: 12, color: 'var(--text3)' }}>{r.error}</div>
        </div>
      ))}

      <button className="btn btn-primary" style={{ marginTop: 20 }} onClick={onReset}>
        Pay More Fines
      </button>
    </div>
  );
}

export default function PayFines() {
  const location = useLocation();
  const preselect = location.state?.preselect ?? [];

  const [challans, setChallans]   = useState([]);
  const [loading, setLoading]     = useState(true);
  const [selected, setSelected]   = useState(new Set(preselect));
  const [showModal, setShowModal] = useState(false);
  const [results, setResults]     = useState(null);

  useEffect(() => {
    api.get('/api/user/challans')
      .then(r => {
        const all = r.data?.data?.challans ?? [];
        setChallans(all.filter(c => c.status === 'unpaid'));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function toggle(id) {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function selectAll() { setSelected(new Set(challans.map(c => c.challan_id))); }
  function clearAll()  { setSelected(new Set()); }

  const selectedChallans = useMemo(
    () => challans.filter(c => selected.has(c.challan_id)),
    [challans, selected],
  );

  const total = useMemo(
    () => selectedChallans.reduce((s, c) => s + Number(c.total_fine ?? 0), 0),
    [selectedChallans],
  );

  if (results) {
    return <SuccessScreen results={results} onReset={() => { setResults(null); setSelected(new Set()); setLoading(true); api.get('/api/user/challans').then(r => setChallans((r.data?.data?.challans ?? []).filter(c => c.status === 'unpaid'))).finally(() => setLoading(false)); }} />;
  }

  return (
    <div>
      <div className="ph">
        <h1>💳 Pay Fines</h1>
        <p>Select one or more unpaid challans to pay at once</p>
      </div>

      {loading ? (
        <div style={{ color: 'var(--text2)', fontSize: 13, padding: 16 }}>Loading…</div>
      ) : challans.length === 0 ? (
        <div className="card">
          <div className="empty"><div className="ei">✅</div><p>No unpaid challans — you're all clear!</p></div>
        </div>
      ) : (
        <>
          {/* Controls */}
          <div className="card" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="btn btn-sec btn-sm" onClick={selectAll}>Select All ({challans.length})</button>
              <button className="btn btn-sec btn-sm" onClick={clearAll}>Clear</button>
              <span style={{ marginLeft: 'auto', fontSize: 14, color: 'var(--text2)' }}>
                {selected.size} selected
              </span>
              {total > 0 && (
                <span style={{ fontWeight: 700, fontSize: 16, color: 'var(--tc)' }}>{fmtMoney(total)}</span>
              )}
              <button
                className="btn btn-suc"
                disabled={selected.size === 0}
                onClick={() => setShowModal(true)}
              >
                💳 Pay Selected
              </button>
            </div>
          </div>

          {/* Challan cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
            {challans.map(c => {
              const overdue = isOverdue(c);
              const checked = selected.has(c.challan_id);
              return (
                <div
                  key={c.challan_id}
                  onClick={() => toggle(c.challan_id)}
                  style={{
                    background: checked ? 'rgba(16,185,129,0.08)' : 'var(--bg2)',
                    border: `2px solid ${checked ? 'var(--tc)' : overdue ? 'rgba(239,68,68,0.4)' : 'var(--border)'}`,
                    borderRadius: 12, padding: '14px 16px', cursor: 'pointer', transition: 'all 0.15s',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                    <div>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 14, letterSpacing: 1 }}>
                        {c.vehicle_number}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>{c.violation_name}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(c.challan_id)}
                      onClick={e => e.stopPropagation()}
                      style={{ width: 18, height: 18, accentColor: 'var(--tc)' }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text3)' }}>Due {fmtDate(c.due_date)}</div>
                      {overdue && <div style={{ fontSize: 11, color: '#f87171', fontWeight: 600 }}>+{fmtMoney(c.late_fee)} late fee</div>}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 18, fontWeight: 800, color: overdue ? '#f87171' : 'var(--text1)' }}>
                        {fmtMoney(c.total_fine)}
                      </div>
                      {overdue && <div style={{ fontSize: 11, color: '#f87171', fontWeight: 600 }}>OVERDUE</div>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {showModal && (
        <PaymentModal
          challans={selectedChallans}
          total={total}
          onClose={() => setShowModal(false)}
          onSuccess={res => { setShowModal(false); setResults(res); }}
        />
      )}
    </div>
  );
}
