import { Check, Circle } from 'lucide-react';
import { evaluatePasswordStrength } from '@/utils/passwordStrength';
import { cn } from '@/utils/cn';

export default function PasswordStrengthMeter({ password = '' }) {
  const { checks, score, maxScore, label, barClass } = evaluatePasswordStrength(password);

  return (
    <div className="space-y-2 rounded-xl border border-line bg-surface-secondary p-3">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-ink-secondary">Password Strength</span>
        <span className="font-bold text-ink-primary">{label}</span>
      </div>

      <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
        {Array.from({ length: maxScore }).map((_, idx) => (
          <span
            key={idx}
            className={cn(
              'h-1.5 rounded-full transition-colors',
              idx < score ? barClass : 'bg-line'
            )}
          />
        ))}
      </div>

      <ul className="grid gap-1 sm:grid-cols-2">
        {checks.map((check) => (
          <li
            key={check.key}
            className={cn(
              'flex items-center gap-1.5 text-[11px]',
              check.passed ? 'font-medium text-emerald-700' : 'text-ink-secondary'
            )}
          >
            {check.passed ? (
              <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
            )}
            <span>{check.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
