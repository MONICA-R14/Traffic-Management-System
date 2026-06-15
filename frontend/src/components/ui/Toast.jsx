import React, { createContext, useContext, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';

const ToastContext = createContext(null);

const TYPE_CLS  = { success: 'ts', error: 'te', info: 'ti', warning: 'tw' };
const TYPE_ICON = { success: '✓', error: '✕', info: 'ℹ', warning: '⚠' };

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((msg, type = 'info', duration = 3000) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration);
  }, []);

  const dismiss = (id) => setToasts(prev => prev.filter(t => t.id !== id));

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {createPortal(
        <div id="toast-container">
          {toasts.map(t => (
            <div
              key={t.id}
              className={`toast ${TYPE_CLS[t.type] ?? 'ti'}`}
              onClick={() => dismiss(t.id)}
            >
              <span>{TYPE_ICON[t.type] ?? 'ℹ'}</span>
              <span>{t.msg}</span>
            </div>
          ))}
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx.showToast;
}
