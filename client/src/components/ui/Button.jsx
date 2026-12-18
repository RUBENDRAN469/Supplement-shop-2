import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';

const VARIANT_CLASSES = {
  primary: 'bg-accent-yellow text-ink-primary hover:bg-[#CA9A06] shadow-sm',
  dark: 'bg-surface-dark text-surface-primary hover:bg-[#2E2E2E] shadow-sm',
  outline:
    'border border-line bg-surface-primary text-ink-primary hover:border-ink-primary hover:bg-surface-secondary',
  soft: 'border border-accent-yellowSoft bg-accent-yellowLight text-ink-primary hover:bg-accent-yellowSoft',
  ghost: 'text-ink-primary hover:bg-surface-secondary',
};

const SIZE_CLASSES = {
  sm: 'px-3.5 py-2 text-xs rounded-lg',
  md: 'px-5 py-2.5 text-sm rounded-xl',
  lg: 'px-6 py-3.5 text-sm rounded-xl',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  to,
  loading = false,
  disabled = false,
  children,
  ...props
}) {
  const classes = cn(
    'inline-flex items-center justify-center gap-2 font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className
  );

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} disabled={disabled || loading} className={classes} {...props}>
      {children}
    </button>
  );
}
