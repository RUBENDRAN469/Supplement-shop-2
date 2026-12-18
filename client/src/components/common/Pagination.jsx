import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';

export default function Pagination({ page, totalPages, onPageChange }) {
  if (!totalPages || totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-2">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        aria-label="Previous page"
        className="inline-flex h-10 items-center gap-1 rounded-xl border border-line bg-surface-primary px-3 text-xs font-semibold text-ink-primary transition-colors hover:border-ink-primary disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Prev
      </button>

      {pages.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onPageChange(p)}
          aria-current={p === page ? 'page' : undefined}
          className={cn(
            'inline-flex h-10 w-10 items-center justify-center rounded-xl border text-xs font-bold transition-colors',
            p === page
              ? 'border-accent-yellow bg-accent-yellow text-ink-primary shadow-sm'
              : 'border-line bg-surface-primary text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
          )}
        >
          {p}
        </button>
      ))}

      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        aria-label="Next page"
        className="inline-flex h-10 items-center gap-1 rounded-xl border border-line bg-surface-primary px-3 text-xs font-semibold text-ink-primary transition-colors hover:border-ink-primary disabled:cursor-not-allowed disabled:opacity-40"
      >
        Next
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
