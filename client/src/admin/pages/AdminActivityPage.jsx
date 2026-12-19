import { useCallback, useEffect, useState } from 'react';
import { Activity, Search } from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdminToast } from '../components/AdminToast';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminStatusBadge,
  AdminTableSkeleton,
  CsvExportButton,
} from '../components/AdminPrimitives';

export default function AdminActivityPage() {
  const { pushToast } = useAdminToast();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listActivity(150);
      setLogs(res.data || []);
    } catch (err) {
      pushToast({ title: 'Failed to load activity log', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filtered = logs.filter((l) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return `${l.adminEmail} ${l.action} ${l.module} ${l.targetLabel} ${l.details}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Audit Trail"
        title="Admin Activity Log"
        subtitle="Immutable log of administrator sign-ins, order mutations, catalog updates, and settings changes."
        actions={
          <CsvExportButton
            filename="aurea-admin-activity.csv"
            rows={filtered}
            headers={[
              { label: 'Timestamp', key: 'createdAt' },
              { label: 'Admin Email', key: 'adminEmail' },
              { label: 'Module', key: 'module' },
              { label: 'Action', key: 'action' },
              { label: 'Target', key: 'targetLabel' },
              { label: 'Details', key: 'details' },
            ]}
          />
        }
      />

      <div className="rounded-2xl border border-line bg-surface-primary p-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by action, module, target, or admin email..."
            className="w-full rounded-xl border border-line bg-surface-secondary py-2 pl-9 pr-3 text-xs outline-none"
          />
        </div>
      </div>

      {loading ? (
        <AdminTableSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState icon={Activity} title="No admin activity logged yet" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface-primary shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">Module</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target & Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((log, idx) => (
                <tr key={log._id || idx} className="hover:bg-surface-secondary/40">
                  <td className="px-4 py-3 whitespace-nowrap text-ink-secondary">
                    {new Date(log.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 font-semibold">{log.adminEmail}</td>
                  <td className="px-4 py-3">
                    <AdminStatusBadge status="confirmed" label={log.module} />
                  </td>
                  <td className="px-4 py-3 font-mono font-bold">{log.action}</td>
                  <td className="px-4 py-3 max-w-md truncate text-ink-secondary">
                    {log.targetLabel ? `${log.targetLabel} · ` : ''}
                    {log.details || '—'}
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
