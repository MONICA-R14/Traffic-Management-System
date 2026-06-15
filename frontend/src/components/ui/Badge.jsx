import React from 'react';

const STATUS_MAP = {
  paid:       'bp',
  active:     'ba',
  valid:      'ba',
  claimed:    'ba',
  unpaid:     'bu',
  cancelled:  'bs',
  stolen:     'bs',
  expired:    'bs',
  inactive:   'bs',
  pending:    'bw',
  warning:    'bw',
  disputed:   'bd',
  neutral:    'bc',
  info:       'bc',
  unclaimed:  'bc',
};

export default function Badge({ status, label }) {
  const cls = STATUS_MAP[String(status ?? '').toLowerCase()] ?? 'bc';
  return (
    <span className={`badge ${cls}`}>
      {label ?? status ?? '—'}
    </span>
  );
}
