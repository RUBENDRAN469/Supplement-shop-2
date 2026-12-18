import { useEffect } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/utils/cn';

const MotionDiv = motion.div;

export default function Modal({
  open,
  onClose,
  title,
  maxWidthClass = 'max-w-lg',
  children,
}) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <MotionDiv
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Dialog'}
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-surface-dark/60 px-4 pt-16 backdrop-blur-sm sm:pt-24"
          onClick={onClose}
        >
          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'w-full rounded-3xl border border-line bg-surface-primary p-5 shadow-2xl sm:p-6',
              maxWidthClass
            )}
          >
            {title && (
              <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
                <span className="font-heading text-sm font-bold uppercase tracking-wider text-ink-primary">
                  {title}
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={`Close ${title}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-secondary text-ink-primary hover:border-ink-primary"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
            {children}
          </MotionDiv>
        </MotionDiv>
      )}
    </AnimatePresence>
  );
}
