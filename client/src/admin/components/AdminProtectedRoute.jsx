import { Navigate, useLocation } from 'react-router-dom';
import { useAdminAuth } from '../hooks/useAdminAuth';
import AdminAccessDeniedPage from '../pages/AdminAccessDeniedPage';

const DEFAULT_ALLOWED = ['admin', 'staff', 'inventory_manager'];

export default function AdminProtectedRoute({ children, allowedRoles = DEFAULT_ALLOWED }) {
  const { admin, authStatus, loading } = useAdminAuth();
  const location = useLocation();

  if (loading || authStatus === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-secondary p-6">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-surface-primary p-8 shadow-sm">
          <div className="h-6 w-40 animate-pulse rounded bg-surface-secondary" />
          <div className="h-24 w-full animate-pulse rounded-xl bg-surface-secondary" />
        </div>
      </div>
    );
  }

  if (authStatus === 'unauthenticated') {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/admin/login?redirect=${redirect}`} replace />;
  }

  if (authStatus === 'forbidden' || !admin) {
    return <AdminAccessDeniedPage currentRole="customer" requiredRoles={allowedRoles} />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(admin.role)) {
    return <AdminAccessDeniedPage currentRole={admin.role} requiredRoles={allowedRoles} />;
  }

  return children;
}
