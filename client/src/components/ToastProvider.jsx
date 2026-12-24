'use client';

import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message, type = 'info', duration = 3500) => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, type }]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
    },
    [removeToast]
  );

  const toast = {
    success: (msg, duration) => addToast(msg, 'success', duration),
    error: (msg, duration) => addToast(msg, 'error', duration),
    info: (msg, duration) => addToast(msg, 'info', duration),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}

      {/* Positioned at Top Right (below navbar) */}
      <div
        style={{
          position: 'fixed',
          top: '76px',
          right: '20px',
          zIndex: 9999,
          maxWidth: '380px',
          width: 'calc(100% - 40px)',
          pointerEvents: 'none',
        }}
        className="flex flex-col gap-2.5"
      >
        {toasts.map((t) => {
          const isSuccess = t.type === 'success';
          const isError = t.type === 'error';

          return (
            <div
              key={t.id}
              style={{ pointerEvents: 'auto' }}
              className={`flex items-start gap-3 rounded-2xl border p-3.5 shadow-xl backdrop-blur-xl transition-all duration-300 ${
                isSuccess
                  ? 'border-blue-200 bg-white/95 text-slate-800 shadow-blue-200/60'
                  : isError
                  ? 'border-red-200 bg-red-50/95 text-red-900 shadow-red-200/50'
                  : 'border-sky-200 bg-white/95 text-slate-800 shadow-sky-200/60'
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {isSuccess ? (
                  <CheckCircle2 className="h-5 w-5 text-blue-600" />
                ) : isError ? (
                  <AlertCircle className="h-5 w-5 text-red-600" />
                ) : (
                  <Info className="h-5 w-5 text-sky-600" />
                )}
              </div>

              <p className="flex-1 text-sm font-medium leading-snug">{t.message}</p>

              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside a <ToastProvider>');
  }
  return ctx;
}