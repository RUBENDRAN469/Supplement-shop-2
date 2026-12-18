import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';

export default function Breadcrumb({ items = [], className }) {
  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Breadcrumb"
      className={cn('flex flex-wrap items-center gap-1.5 text-xs font-medium text-ink-secondary', className)}
    >
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-ink-secondary/70" aria-hidden="true" />}
            {isLast || !item.to ? (
              <span className={cn(isLast && 'font-semibold text-ink-primary')}>{item.label}</span>
            ) : (
              <Link to={item.to} className="hover:text-ink-primary transition-colors">
                {item.label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
