import Button from '@/components/ui/Button';
import { cn } from '@/utils/cn';

export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  className,
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-line bg-surface-secondary px-6 py-12 text-center',
        className
      )}
    >
      {Icon && (
        <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-yellow text-ink-primary shadow-sm">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <p className="font-heading text-lg font-bold text-ink-primary">{title}</p>
      {description && (
        <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">{description}</p>
      )}
      {actionLabel && (actionTo || onAction) && (
        <div className="mt-6">
          <Button to={actionTo} onClick={onAction} variant="primary" size="md">
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
