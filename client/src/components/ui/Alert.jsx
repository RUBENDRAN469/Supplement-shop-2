import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { cn } from '@/utils/cn';

const ALERT_STYLES = {
  info: {
    container: 'border-accent-yellowSoft bg-accent-yellowLight text-ink-primary',
    icon: Info,
  },
  warning: {
    container: 'border-accent-yellow bg-accent-yellowLight text-ink-primary',
    icon: ShieldAlert,
  },
  success: {
    container: 'border-ink-primary/20 bg-surface-secondary text-ink-primary',
    icon: CheckCircle2,
  },
  error: {
    container: 'border-red-300 bg-red-50 text-red-900',
    icon: AlertCircle,
  },
};

export default function Alert({ variant = 'info', title, className, children }) {
  const style = ALERT_STYLES[variant] || ALERT_STYLES.info;
  const Icon = style.icon;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-3 rounded-xl border p-4 text-xs', style.container, className)}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-heading text-sm font-bold">{title}</p>}
        <div className={cn(title && 'mt-0.5', 'leading-relaxed')}>{children}</div>
      </div>
    </div>
  );
}
