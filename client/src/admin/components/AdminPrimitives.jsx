import { motion, useReducedMotion } from 'framer-motion';
import { Download } from 'lucide-react';
import { downloadCsvFile } from './AdminCsvUtils';

const MotionDiv = motion.div;

export function AdminPageHeader({ eyebrow = 'Admin Console', title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <span className="inline-block rounded-full bg-accent-yellowLight px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-primary">
          {eyebrow}
        </span>
        <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-ink-secondary">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function AdminStatCard({ label, value, hint, icon: Icon, tone = 'default', delay = 0 }) {
  const prefersReduced = useReducedMotion();
  const badgeBg =
    tone === 'warning'
      ? 'bg-amber-100 text-amber-800'
      : tone === 'danger'
        ? 'bg-red-100 text-red-700'
        : tone === 'dark'
          ? 'bg-surface-dark text-accent-yellow'
          : 'bg-accent-yellow text-ink-primary';

  return (
    <MotionDiv
      initial={prefersReduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay }}
      className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">{label}</p>
          <p className="mt-2 font-heading text-2xl font-bold text-ink-primary">{value}</p>
          {hint && <p className="mt-1 text-xs text-ink-secondary">{hint}</p>}
        </div>
        {Icon && (
          <div className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${badgeBg}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
    </MotionDiv>
  );
}

const STATUS_STYLE_MAP = {
  paid: 'bg-emerald-100 text-emerald-800',
  captured: 'bg-emerald-100 text-emerald-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  approved: 'bg-emerald-100 text-emerald-800',
  in_stock: 'bg-emerald-100 text-emerald-800',
  active: 'bg-emerald-100 text-emerald-800',
  notified: 'bg-emerald-100 text-emerald-800',
  resolved: 'bg-slate-100 text-slate-700',
  healthy: 'bg-emerald-100 text-emerald-800',
  confirmed: 'bg-accent-yellowLight text-ink-primary',
  processing: 'bg-accent-yellowLight text-ink-primary',
  packed: 'bg-accent-yellowLight text-ink-primary',
  shipped: 'bg-blue-100 text-blue-800',
  out_for_delivery: 'bg-blue-100 text-blue-800',
  pending: 'bg-amber-100 text-amber-800',
  pending_payment: 'bg-amber-100 text-amber-800',
  pending_gateway_review: 'bg-amber-100 text-amber-800',
  initiated: 'bg-blue-100 text-blue-800',
  low_stock: 'bg-amber-100 text-amber-800',
  '90d': 'bg-amber-100 text-amber-800',
  '60d': 'bg-orange-100 text-orange-800',
  '30d': 'bg-red-100 text-red-700',
  expired: 'bg-red-100 text-red-800',
  out_of_stock: 'bg-red-100 text-red-800',
  failed: 'bg-red-100 text-red-800',
  cancelled: 'bg-red-100 text-red-800',
  draft: 'bg-slate-100 text-slate-700',
  pending_approval: 'bg-amber-100 text-amber-800',
  sent_to_supplier: 'bg-blue-100 text-blue-800',
  partially_received: 'bg-accent-yellowLight text-ink-primary',
  received: 'bg-emerald-100 text-emerald-800',
  inactive: 'bg-slate-100 text-slate-600',
  open: 'bg-amber-100 text-amber-800',
  in_progress: 'bg-blue-100 text-blue-800',
  waiting_for_customer: 'bg-accent-yellowLight text-ink-primary',
  closed: 'bg-slate-200 text-slate-700',
  low: 'bg-slate-100 text-slate-700',
  medium: 'bg-amber-100 text-amber-800',
  high: 'bg-orange-100 text-orange-800',
  urgent: 'bg-red-100 text-red-700',
  rejected: 'bg-red-100 text-red-800',
  blocked: 'bg-red-100 text-red-800',
  refunded: 'bg-purple-100 text-purple-800',
  return_requested: 'bg-orange-100 text-orange-800',
  return_approved: 'bg-emerald-100 text-emerald-800',
  return_rejected: 'bg-red-100 text-red-800',
  returned: 'bg-slate-100 text-slate-700',
  archived: 'bg-slate-100 text-slate-600',
  untracked: 'bg-slate-100 text-slate-600',
};

export function AdminStatusBadge({ status, label }) {
  const key = String(status || '').toLowerCase();
  const cls = STATUS_STYLE_MAP[key] || 'bg-surface-secondary text-ink-secondary';
  const text = label || String(status || 'unknown').replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${cls}`}
    >
      {text}
    </span>
  );
}

export function AdminTableSkeleton({ rows = 6 }) {
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface-primary p-5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-11 animate-pulse rounded-xl bg-surface-secondary" />
      ))}
    </div>
  );
}

export function AdminEmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface-secondary/60 px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-yellowLight text-ink-primary">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      )}
      <h3 className="font-heading text-base font-bold text-ink-primary">{title}</h3>
      {description && <p className="mt-1 max-w-md text-xs text-ink-secondary">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function CsvExportButton({ filename, headers, rows, label = 'Export CSV' }) {
  return (
    <button
      type="button"
      onClick={() => downloadCsvFile(filename, headers, rows)}
      className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface-primary px-3.5 py-2 text-xs font-bold text-ink-primary shadow-sm transition-colors hover:border-ink-primary hover:bg-surface-secondary"
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </button>
  );
}

export function formatInr(val) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(val || 0));
}

export function formatDateShort(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
