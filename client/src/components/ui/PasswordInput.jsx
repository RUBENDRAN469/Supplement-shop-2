import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/utils/cn';

export default function PasswordInput({
  label = 'Password',
  error,
  hint,
  className,
  inputClassName,
  id,
  ...props
}) {
  const [visible, setVisible] = useState(false);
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
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          aria-invalid={Boolean(error) || undefined}
          className={cn(
            'w-full rounded-xl border bg-surface-secondary py-2.5 pl-3.5 pr-11 text-sm text-ink-primary placeholder:text-ink-secondary transition-colors focus:bg-surface-primary focus:outline-none',
            error ? 'border-red-500 focus:border-red-600' : 'border-line focus:border-accent-yellow',
            inputClassName
          )}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-primary hover:text-ink-primary"
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
      {!error && hint && <p className="mt-1 text-xs text-ink-secondary">{hint}</p>}
    </div>
  );
}
