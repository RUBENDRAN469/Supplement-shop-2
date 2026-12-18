import { cn } from '@/utils/cn';

const CARD_TONES = {
  white: 'border border-line bg-surface-primary text-ink-primary shadow-sm',
  muted: 'border border-line bg-surface-secondary text-ink-primary',
  softYellow: 'border border-accent-yellowSoft bg-accent-yellowLight text-ink-primary',
  dark: 'bg-surface-dark text-surface-primary shadow-sm',
};

export default function Card({
  tone = 'white',
  hoverable = false,
  className,
  children,
  ...props
}) {
  return (
    <div
      className={cn(
        'rounded-2xl p-5',
        CARD_TONES[tone],
        hoverable &&
          'transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-yellow hover:shadow-md',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
