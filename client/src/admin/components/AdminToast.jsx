import { useCallback, useContext, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { AdminToastContext } from '../hooks/adminContextValues';

const MotionDiv = motion.div;

export function AdminToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ title, message = '', type = 'success', duration = 3500 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, message, type }]);
      if (duration > 0) {
        window.setTimeout(() => dismiss(id), duration);
      }
    },
    [dismiss]
  );

  const value = useMemo(() => ({ pushToast, dismiss }), [pushToast, dismiss]);

  return (
    <AdminToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-[80] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      >
        <AnimatePresence>
          {toasts.map((t) => {
            const Icon =
              t.type === 'error' ? AlertCircle : t.type === 'info' ? Info : CheckCircle2;
            const ringClass =
              t.type === 'error'
                ? 'border-red-300 bg-red-50 text-red-900'
                : t.type === 'info'
                  ? 'border-line bg-surface-primary text-ink-primary'
                  : 'border-accent-yellow bg-surface-dark text-surface-primary';
            return (
              <MotionDiv
                key={t.id}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-lg ${ringClass}`}
              >
                <Icon
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    t.type === 'success' ? 'text-accent-yellow' : ''
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-heading text-sm font-bold">{t.title}</p>
                  {t.message && <p className="mt-0.5 text-xs opacity-85">{t.message}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="Close notification"
                  className="rounded-lg p-1 opacity-70 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </MotionDiv>
            );
          })}
        </AnimatePresence>
      </div>
    </AdminToastContext.Provider>
  );
}

export function useAdminToast() {
  const ctx = useContext(AdminToastContext);
  if (!ctx) throw new Error('useAdminToast must be used inside AdminToastProvider');
  return ctx;
}
