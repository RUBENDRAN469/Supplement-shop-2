import { Minus, Plus } from 'lucide-react';
import { cn } from '@/utils/cn';

export default function QuantitySelector({
  value,
  min = 1,
  max = 99,
  onChange,
  itemLabel = 'item',
  size = 'md',
  className,
}) {
  const isSmall = size === 'sm';

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-line bg-surface-secondary',
        className
      )}
    >
      <button
        type="button"
        disabled={value <= min}
        aria-label={`Decrease quantity of ${itemLabel}`}
        onClick={() => onChange(Math.max(min, value - 1))}
        className={cn(
          'text-ink-primary transition-colors hover:text-[#B45309] disabled:cursor-not-allowed disabled:opacity-40',
          isSmall ? 'p-2' : 'p-3'
        )}
      >
        <Minus className={isSmall ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
      </button>

      <span
        aria-live="polite"
        className={cn(
          'text-center font-bold text-ink-primary',
          isSmall ? 'w-8 text-xs' : 'w-10 text-sm'
        )}
      >
        {value}
      </span>

      <button
        type="button"
        disabled={value >= max}
        aria-label={`Increase quantity of ${itemLabel}`}
        onClick={() => onChange(Math.min(max, value + 1))}
        className={cn(
          'text-ink-primary transition-colors hover:text-[#B45309] disabled:cursor-not-allowed disabled:opacity-40',
          isSmall ? 'p-2' : 'p-3'
        )}
      >
        <Plus className={isSmall ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
      </button>
    </div>
  );
}
