import { useCallback, useEffect, useState } from 'react';
import { Check, MessageSquare, Star, Trash2, X } from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdminToast } from '../components/AdminToast';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminStatusBadge,
  AdminTableSkeleton,
  formatDateShort,
} from '../components/AdminPrimitives';

export default function AdminReviewsPage() {
  const { pushToast } = useAdminToast();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listReviews();
      setReviews(res.data || []);
    } catch (err) {
      pushToast({ title: 'Failed to load reviews', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleAction = async (rev, payload) => {
    try {
      await adminApi.moderateReview(rev.productSlug, rev.id, payload);
      pushToast({
        title: payload.delete ? 'Review deleted' : `Review marked ${payload.status}`,
        message: rev.productName,
      });
      loadReviews();
    } catch (err) {
      pushToast({ title: 'Moderation failed', message: err.message, type: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Moderation"
        title="Customer Product Reviews"
        subtitle="Approve, reject, or remove genuine customer product reviews displayed on supplement pages."
      />

      {loading ? (
        <AdminTableSkeleton rows={5} />
      ) : reviews.length === 0 ? (
        <AdminEmptyState
          icon={MessageSquare}
          title="No customer reviews submitted yet"
          description="Only genuine verified customer reviews appear here; no synthetic reviews are generated."
        />
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div key={rev.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface-primary p-5 shadow-sm sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-sm font-bold text-ink-primary">{rev.productName}</span>
                  <AdminStatusBadge status={rev.status} />
                  <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[#B45309]">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    {rev.rating}/5
                  </span>
                </div>
                {rev.title && <p className="text-xs font-bold">{rev.title}</p>}
                <p className="text-xs text-ink-secondary">{rev.comment}</p>
                <p className="text-[11px] text-ink-secondary">
                  By {rev.authorName} · {formatDateShort(rev.createdAt)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleAction(rev, { status: 'approved' })}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-3 py-1.5 font-bold text-emerald-800"
                >
                  <Check className="h-3.5 w-3.5" />
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => handleAction(rev, { status: 'rejected' })}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-3 py-1.5 font-bold text-amber-800"
                >
                  <X className="h-3.5 w-3.5" />
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => handleAction(rev, { delete: true })}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-100 px-3 py-1.5 font-bold text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
