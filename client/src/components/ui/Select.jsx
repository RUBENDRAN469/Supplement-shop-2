import { useId } from 'react';
import { cn } from '@/utils/cn';

export default function Select({
  label,
  error,
  options = [],
  placeholder,
  className,
  selectClassName,
  id,
  children,
  ...props
}) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label htmlFor={selectId} className="block text-xs font-semibold text-ink-primary">
          {label}
        </label>
      )}
      <select
        id={selectId}
        aria-invalid={Boolean(error) || undefined}
        className={cn(
          'w-full rounded-xl border border-line bg-surface-primary px-3 py-2.5 text-sm text-ink-primary focus:border-accent-yellow focus:outline-none',
          label && 'mt-1.5',
          error && 'border-red-500',
          selectClassName
        )}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
        {children}
      </select>
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
