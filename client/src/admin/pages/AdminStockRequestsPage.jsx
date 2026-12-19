import { useCallback, useEffect, useState } from 'react';
import { BellRing, Check, MailCheck } from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdminToast } from '../components/AdminToast';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminStatusBadge,
  AdminTableSkeleton,
  CsvExportButton,
  formatDateShort,
} from '../components/AdminPrimitives';

export default function AdminStockRequestsPage() {
  const { pushToast } = useAdminToast();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listStockAlerts();
      setAlerts(res.data || []);
    } catch (err) {
      pushToast({ title: 'Failed to load stock alerts', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const filtered = alerts.filter((a) => statusFilter === 'all' || a.status === statusFilter);

  const handleUpdate = async (alert, status) => {
    try {
      await adminApi.updateStockAlert(alert._id, { status });
      pushToast({ title: `Marked as ${status}`, message: `${alert.email} (${alert.sku})` });
      loadAlerts();
    } catch (err) {
      pushToast({ title: 'Update failed', message: err.message, type: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Customer Demand"
        title="Back-in-Stock Requests"
        subtitle="Track customers waiting on out-of-stock supplement flavours and sizes."
        actions={
          <CsvExportButton
            filename="aurea-back-in-stock-requests.csv"
            rows={filtered}
            headers={[
              { label: 'Email', key: 'email' },
              { label: 'Customer Name', key: 'name' },
              { label: 'Product', key: 'productName' },
              { label: 'SKU', key: 'sku' },
              { label: 'Flavour', key: 'flavour' },
              { label: 'Size', key: 'sizeLabel' },
              { label: 'Status', key: 'status' },
              { label: 'Requested', key: 'createdAt' },
            ]}
          />
        }
      />

      <div className="inline-flex rounded-xl border border-line bg-surface-primary p-1 text-xs">
        {['all', 'pending', 'notified', 'resolved'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-lg px-3 py-1.5 font-bold capitalize ${
              statusFilter === st ? 'bg-accent-yellow text-ink-primary' : 'text-ink-secondary'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {loading ? (
        <AdminTableSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          icon={BellRing}
          title="No back-in-stock requests yet"
          description="When a customer requests restock notification on an out-of-stock variant, it appears here."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface-primary shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Supplement & Variant</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Requested</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((item) => (
                <tr key={item._id} className="hover:bg-surface-secondary/50">
                  <td className="px-4 py-3">
                    <p className="font-bold text-ink-primary">{item.email}</p>
                    {item.name && <p className="text-[11px] text-ink-secondary">{item.name}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{item.productName}</p>
                    <p className="text-[11px] text-ink-secondary">
                      {item.flavour} {item.sizeLabel ? `· ${item.sizeLabel}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold">{item.sku}</td>
                  <td className="px-4 py-3">
                    <AdminStatusBadge status={item.status} />
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{formatDateShort(item.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleUpdate(item, 'notified')}
                        className="inline-flex items-center gap-1 rounded-lg bg-accent-yellow px-2.5 py-1 font-bold text-ink-primary"
                      >
                        <MailCheck className="h-3.5 w-3.5" />
                        Mark Notified
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdate(item, 'resolved')}
                        className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 font-bold hover:bg-surface-secondary"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Resolve
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
