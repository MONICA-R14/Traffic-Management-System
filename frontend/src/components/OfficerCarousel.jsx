import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Badge from './ui/Badge';
import api from '../services/api';
import '../styles/carousel.css';

// Active card sits at position 5 in nth-child (1-indexed) = index 4 (0-indexed).
// We always render WINDOW items, reordered so the active officer lands at CENTER.
const WINDOW = 9;
const CENTER = 4;

// risk_level → Badge status that maps to the existing theme classes
const RISK_STATUS = {
  LOW:    'active',   // bp → green
  MEDIUM: 'pending',  // bw → yellow
  HIGH:   'unpaid',   // bu → red
};

function fmtPct(n) {
  if (n === undefined || n === null) return '—';
  return (Number(n) * 100).toFixed(1) + '%';
}

export default function OfficerCarousel() {
  const [officers,   setOfficers]   = useState([]);
  const [activeIdx,  setActiveIdx]  = useState(0);
  const [loading,    setLoading]    = useState(true);
  const [fetchError, setFetchError] = useState('');

  useEffect(() => {
    api.get('/api/admin/analytics/officers')
      .then(res => {
        const list = res.data?.data?.officers ?? [];
        setOfficers(list);
        setActiveIdx(0);
      })
      .catch(err => setFetchError(err.response?.data?.message ?? 'Could not load officer data'))
      .finally(() => setLoading(false));
  }, []);

  // Build a 9-slot window around activeIdx, wrapping circularly.
  const displaySlots = useMemo(() => {
    if (!officers.length) return [];
    const n = officers.length;
    return Array.from({ length: WINDOW }, (_, i) => {
      const offset = i - CENTER;
      return officers[((activeIdx + offset) % n + n) % n];
    });
  }, [officers, activeIdx]);

  const prev = useCallback(() => {
    setActiveIdx(i => (i - 1 + officers.length) % officers.length);
  }, [officers.length]);

  const next = useCallback(() => {
    setActiveIdx(i => (i + 1) % officers.length);
  }, [officers.length]);

  if (loading) {
    return (
      <div className="card" style={{ color: 'var(--text3)', fontSize: 13 }}>
        Loading officer showcase…
      </div>
    );
  }
  if (fetchError) {
    return (
      <div className="card">
        <div className="alert-b alert-d">{fetchError}</div>
      </div>
    );
  }
  if (!officers.length) return null;

  const activeOfficer = officers[activeIdx];

  return (
    <div className="oc-wrap">
      {/* Header row */}
      <div className="oc-header">
        <span className="card-title">👮 Officer Showcase</span>
        <span className="oc-counter">
          {activeOfficer.officer_name} &mdash; {activeIdx + 1} / {officers.length}
        </span>
      </div>

      <section className="carousel">
        {/* Nav buttons sit in grid-row: 1, above the list */}
        <div className="carousel__nav">
          <button className="oc-btn prev" onClick={prev} aria-label="Previous officer">
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path d="M9.586 4l-6.586 6.586a2 2 0 0 0 0 2.828l6.586 6.586a2 2 0 0 0 2.18.434l.145-.068a2 2 0 0 0 1.089-1.78v-2.586h7a2 2 0 0 0 2-2v-4l-.005-.15a2 2 0 0 0-1.995-1.85l-7-.001v-2.585a2 2 0 0 0-3.414-1.414z"/>
            </svg>
            <span>Prev</span>
          </button>
          <button className="oc-btn next" onClick={next} aria-label="Next officer">
            <span>Next</span>
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path d="M12.089 3.634a2 2 0 0 0-1.089 1.78l-.001 2.586h-6.999a2 2 0 0 0-2 2v4l.005.15a2 2 0 0 0 1.995 1.85l6.999-.001.001 2.587a2 2 0 0 0 3.414 1.414l6.586-6.586a2 2 0 0 0 0-2.828l-6.586-6.586a2 2 0 0 0-2.18-.434l-.145.068z"/>
            </svg>
          </button>
        </div>

        {/* Carousel list — active always at index CENTER (nth-child 5) */}
        <ul className="carousel__list">
          {displaySlots.map((officer, i) => {
            const isActive = i === CENTER;
            return (
              <li
                key={`slot-${i}-${officer.user_id}`}
                className="carousel__item"
                {...(isActive ? { 'data-active': true } : {})}
                onClick={isActive ? undefined : (i < CENTER ? prev : next)}
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === 'ArrowLeft')  prev();
                  if (e.key === 'ArrowRight') next();
                }}
              >
                <div className="carousel__box">
                  {/* Avatar — ui-avatars generates an initials-based colored image */}
                  <div className="carousel__image">
                    <img
                      src={`https://ui-avatars.com/api/?name=${encodeURIComponent(officer.officer_name)}&background=random&size=480&length=2&bold=true`}
                      width="480"
                      height="720"
                      alt={officer.officer_name}
                    />
                  </div>

                  {/* Content panel — slides in from left on active */}
                  <div className="carousel__contents">
                    {/* Rendered bottom-up due to flex-direction: column-reverse */}
                    <div className="oc-stats">
                      <div className="oc-stat-row">
                        <span>Challans</span>
                        <strong>{officer.total_challans}</strong>
                      </div>
                      <div className="oc-stat-row">
                        <span>Cancel rate</span>
                        <strong>{fmtPct(officer.cancellation_rate)}</strong>
                      </div>
                      <div className="oc-stat-row">
                        <span>Dispute acc.</span>
                        <strong>{fmtPct(officer.dispute_acceptance_rate)}</strong>
                      </div>
                    </div>

                    <div className="oc-risk">
                      <Badge
                        status={RISK_STATUS[officer.risk_level] ?? 'neutral'}
                        label={`${officer.risk_level ?? '—'} RISK`}
                      />
                      <span className="oc-risk-score">
                        Score: {Math.round(officer.risk_score ?? 0)}
                      </span>
                    </div>

                    <p className="oc-jurisdiction">Zone #{officer.jurisdiction_id}</p>
                    <p className="oc-badge-num">{officer.badge_number}</p>
                    <h2 className="oc-name">{officer.officer_name}</h2>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
