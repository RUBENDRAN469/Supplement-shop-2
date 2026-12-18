import { cn } from '@/utils/cn';

const BADGE_VARIANTS = {
  yellow: 'bg-accent-yellow text-ink-primary',
  soft: 'border border-accent-yellowSoft bg-accent-yellowLight text-ink-primary',
  dark: 'bg-surface-dark text-surface-primary',
  neutral: 'border border-line bg-surface-secondary text-ink-secondary',
};

export default function Badge({ variant = 'yellow', className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
        BADGE_VARIANTS[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
