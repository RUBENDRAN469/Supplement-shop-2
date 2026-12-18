import { cn } from '@/utils/cn';
import {
  PRODUCT_GRID_CLASSES,
  PRODUCT_SIDEBAR_GRID_CLASSES,
} from '@/utils/catalogFilters';

export function SkeletonBox({ className }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse rounded-2xl border border-line bg-surface-secondary',
        className
      )}
    />
  );
}

export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-full flex-col rounded-2xl border border-line bg-surface-primary p-3.5 sm:p-5 shadow-sm"
    >
      <div className="aspect-square animate-pulse rounded-xl bg-surface-secondary" />
      <div className="mt-4 h-3 w-20 animate-pulse rounded bg-surface-secondary" />
      <div className="mt-2 h-5 w-4/5 animate-pulse rounded bg-surface-secondary" />
      <div className="mt-4 flex gap-2">
        <div className="h-6 w-20 animate-pulse rounded-lg bg-surface-secondary" />
        <div className="h-6 w-20 animate-pulse rounded-lg bg-surface-secondary" />
      </div>
      <div className="mt-auto pt-4 flex items-center justify-between border-t border-line">
        <div className="h-5 w-16 animate-pulse rounded bg-surface-secondary" />
        <div className="h-8 w-16 animate-pulse rounded-xl bg-surface-secondary" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8, variant = 'default', className }) {
  return (
    <div
      className={cn(
        variant === 'sidebar' ? PRODUCT_SIDEBAR_GRID_CLASSES : PRODUCT_GRID_CLASSES,
        className
      )}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} />
      ))}
    </div>
  );
}
