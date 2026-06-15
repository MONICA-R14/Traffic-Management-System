import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const resolveRef = useRef(null);

  const confirm = useCallback(({
    title    = 'Confirm',
    message  = 'Are you sure?',
    okLabel  = 'Confirm',
    okClass  = 'btn btn-dan btn-sm',
  } = {}) => {
    return new Promise(resolve => {
      resolveRef.current = resolve;
      setState({ title, message, okLabel, okClass });
    });
  }, []);

  const resolve = (val) => {
    setState(null);
    resolveRef.current?.(val);
    resolveRef.current = null;
  };

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {state && createPortal(
        <div className="confirm-overlay">
          <div className="cbox">
            <h3>{state.title}</h3>
            <p>{state.message}</p>
            <div className="crow">
              <button className="btn btn-sec btn-sm" onClick={() => resolve(false)}>Cancel</button>
              <button className={state.okClass}     onClick={() => resolve(true)}>{state.okLabel}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside ConfirmProvider');
  return ctx.confirm;
}
