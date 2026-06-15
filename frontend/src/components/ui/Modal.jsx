import React, { createContext, useContext, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';

const ModalContext = createContext(null);

const SIZE_CLS = { default: '', large: 'modal-lg', small: 'modal-sm' };

export function ModalProvider({ children }) {
  const [stack, setStack] = useState([]);

  const openModal = useCallback(({ title, body, size = 'default', footer } = {}) => {
    setStack(prev => [...prev, { id: Date.now() + Math.random(), title, body, size, footer }]);
  }, []);

  const closeModal = useCallback(() => {
    setStack(prev => prev.slice(0, -1));
  }, []);

  const closeAll = useCallback(() => setStack([]), []);

  return (
    <ModalContext.Provider value={{ openModal, closeModal, closeAll }}>
      {children}
      {stack.length > 0 && createPortal(
        stack.map((m, idx) => (
          <div
            key={m.id}
            className="modal-overlay"
            style={{ zIndex: 500 + idx * 10 }}
            onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal(); }}
          >
            <div className={`modal ${SIZE_CLS[m.size] ?? ''}`}>
              <button className="mc" onClick={closeModal}>&times;</button>
              {m.title && <h2>{m.title}</h2>}
              <div>{m.body}</div>
              {m.footer && <div className="mfoot">{m.footer}</div>}
            </div>
          </div>
        )),
        document.body
      )}
    </ModalContext.Provider>
  );
}

export function useModal() {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error('useModal must be used inside ModalProvider');
  return ctx;
}
