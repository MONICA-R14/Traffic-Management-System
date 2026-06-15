import React, { useState, useRef } from 'react';

export default function EvidenceUpload({ onFiles }) {
  const [info, setInfo] = useState('📎 Drop images here or click to upload');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  function processFiles(fileList) {
    const files = [...fileList].filter(f => f.type.startsWith('image/'));
    if (!files.length) return;
    const results = [];
    let done = 0;
    files.forEach(file => {
      const fr = new FileReader();
      fr.onload = e => {
        results.push({ name: file.name, url: e.target.result });
        done++;
        if (done === files.length) {
          onFiles?.(results);
          setInfo(files.map(f => `📎 ${f.name}`).join(', '));
        }
      };
      fr.readAsDataURL(file);
    });
  }

  return (
    <div
      className={`dropzone ${dragging ? 'drag' : ''}`}
      onDragOver={e => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={e => { e.preventDefault(); setDragging(false); processFiles(e.dataTransfer.files); }}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*"
        style={{ display: 'none' }}
        onChange={e => processFiles(e.target.files)}
      />
      <div style={{ fontSize: 13, whiteSpace: 'pre-line', lineHeight: 1.5 }}>{info}</div>
      <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>PNG, JPG, WEBP — images only</div>
    </div>
  );
}
