import { useId } from 'react';
import { cn } from '@/utils/cn';

export default function Input({
  label,
  error,
  hint,
  leftIcon: LeftIcon,
  className,
  inputClassName,
  id,
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-ink-primary">
          {label}
        </label>
      )}
      <div className={cn('relative', label && 'mt-1.5')}>
        {LeftIcon && (
          <LeftIcon
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
            aria-hidden="true"
          />
        )}
        <input
          id={inputId}
          aria-invalid={Boolean(error) || undefined}
          className={cn(
            'w-full rounded-xl border bg-surface-secondary py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary transition-colors focus:bg-surface-primary focus:outline-none',
            LeftIcon ? 'pl-10 pr-3.5' : 'px-3.5',
            error
              ? 'border-red-500 focus:border-red-600'
              : 'border-line focus:border-accent-yellow',
            inputClassName
          )}
          {...props}
        />
      </div>
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
      {!error && hint && <p className="mt-1 text-xs text-ink-secondary">{hint}</p>}
    </div>
  );
}
