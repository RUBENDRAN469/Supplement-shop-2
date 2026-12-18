import { CheckCircle2, Clock } from 'lucide-react';
import { getOrderStatusMeta } from '@/utils/orderStatus';

export default function OrderStatusTimeline({ order }) {
  if (!order) return null;

  const events =
    Array.isArray(order.statusHistory) && order.statusHistory.length > 0
      ? order.statusHistory
      : [
          {
            status: 'pending_payment',
            timestamp: order.createdAt,
            note: 'Order created.',
          },
          ...(order.paidAt
            ? [
                {
                  status: 'confirmed',
                  timestamp: order.paidAt,
                  note: 'Payment verified.',
                },
              ]
            : []),
          ...(order.cancellationInfo?.cancelledAt
            ? [
                {
                  status: 'cancelled',
                  timestamp: order.cancellationInfo.cancelledAt,
                  note: order.cancellationInfo.reason || 'Order cancelled.',
                },
              ]
            : []),
          ...(order.returnInfo?.requestedAt
            ? [
                {
                  status: 'return_requested',
                  timestamp: order.returnInfo.requestedAt,
                  note: order.returnInfo.reason || 'Return requested.',
                },
              ]
            : []),
        ];

  return (
    <ol className="space-y-4">
      {events.map((evt, idx) => {
        const meta = getOrderStatusMeta(evt.status);
        const isLatest = idx === events.length - 1;
        return (
          <li key={`${evt.status}-${idx}`} className="flex items-start gap-3">
            <span
              className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                isLatest ? 'bg-accent-yellow text-ink-primary' : 'bg-surface-secondary text-ink-secondary'
              }`}
            >
              {isLatest ? (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0 flex-1 border-b border-line pb-3 last:border-b-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-heading text-sm font-bold text-ink-primary">{meta.label}</p>
                {evt.timestamp && (
                  <time className="text-[11px] text-ink-secondary">
                    {new Date(evt.timestamp).toLocaleString()}
                  </time>
                )}
              </div>
              {evt.note && <p className="mt-0.5 text-xs text-ink-secondary">{evt.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
