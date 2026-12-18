import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export default function SectionHeader({ eyebrow, title, subtitle, actionLabel, actionTo }) {
  return (
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div>
        {eyebrow && (
          <span className="inline-block rounded-full border border-accent-yellowSoft bg-accent-yellowLight px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-primary">
            {eyebrow}
          </span>
        )}
        <h2 className="mt-2 font-heading text-2xl font-bold text-ink-primary sm:text-3xl">
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-sm text-ink-secondary">{subtitle}</p>}
      </div>

      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary hover:text-accent-yellow transition-colors"
        >
          {actionLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
