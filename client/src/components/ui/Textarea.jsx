import { useId } from 'react';
import { cn } from '@/utils/cn';

export default function Textarea({
  label,
  error,
  className,
  textareaClassName,
  id,
  rows = 4,
  ...props
}) {
  const generatedId = useId();
  const textareaId = id || generatedId;

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label htmlFor={textareaId} className="block text-xs font-semibold text-ink-primary">
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        aria-invalid={Boolean(error) || undefined}
        className={cn(
          'w-full rounded-xl border bg-surface-secondary px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary transition-colors focus:bg-surface-primary focus:outline-none',
          label && 'mt-1.5',
          error ? 'border-red-500 focus:border-red-600' : 'border-line focus:border-accent-yellow',
          textareaClassName
        )}
        {...props}
      />
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
