import React from 'react';

export default function StatCard({ icon, label, value, trend, valueClass = '' }) {
  return (
    <div className="sc">
      <div className="lbl">
        <span>{label}</span>
        {icon && <span style={{ fontSize: 18 }}>{icon}</span>}
      </div>
      <div className={`val ${valueClass}`}>{value ?? '—'}</div>
      {trend && <div className="chg">{trend}</div>}
    </div>
  );
}
