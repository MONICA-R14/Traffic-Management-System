import React from 'react';
import { useModal } from './Modal';

export default function EvidenceGallery({ evidence = [] }) {
  const { openModal, closeModal } = useModal();

  if (!evidence.length) {
    return (
      <div style={{
        padding: 14, textAlign: 'center', color: 'var(--text3)',
        fontSize: 13, border: '1px dashed var(--border)', borderRadius: 8,
      }}>
        📂 No evidence attached
      </div>
    );
  }

  function viewImage(ev) {
    const isImg = ev.url?.startsWith('data:image');
    openModal({
      title: `📎 ${ev.name}`,
      size: 'large',
      body: (
        <div style={{
          textAlign: 'center', background: 'var(--bg3)',
          borderRadius: 8, padding: 12, minHeight: 200,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {isImg
            ? <img src={ev.url} alt={ev.name} style={{ maxWidth: '100%', maxHeight: '60vh', borderRadius: 6, objectFit: 'contain' }} />
            : <div style={{ color: 'var(--text2)', fontSize: 13 }}>📄 {ev.name}</div>
          }
        </div>
      ),
      footer: <button className="btn btn-sec btn-sm" onClick={closeModal}>Close</button>,
    });
  }

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
      {evidence.map((ev, i) => {
        const isImg = ev.url?.startsWith('data:image');
        return (
          <div
            key={i}
            onClick={() => viewImage(ev)}
            style={{
              cursor: 'pointer',
              border: '1px solid var(--border)',
              borderRadius: 8,
              width: 80, height: 80,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'var(--bg3)',
              overflow: 'hidden',
              transition: 'border-color .2s',
            }}
            onMouseOver={e => e.currentTarget.style.borderColor = 'var(--accent)'}
            onMouseOut={e => e.currentTarget.style.borderColor = 'var(--border)'}
          >
            {isImg
              ? <img src={ev.url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt={ev.name} />
              : <div style={{ fontSize: 10, color: 'var(--text2)', padding: 6, textAlign: 'center', wordBreak: 'break-all' }}>📄 {ev.name}</div>
            }
          </div>
        );
      })}
    </div>
  );
}
