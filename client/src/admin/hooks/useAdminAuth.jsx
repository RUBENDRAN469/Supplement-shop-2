import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AdminAuthContext } from './adminContextValues';
import { adminApi } from '../services/adminApi';

const ADMIN_PANEL_ROLES = new Set(['admin', 'staff', 'inventory_manager']);

export function getAdminLandingRoute(role) {
  if (role === 'staff') return '/admin/orders';
  if (role === 'inventory_manager') return '/admin/inventory';
  return '/admin/dashboard';
}

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [authStatus, setAuthStatus] = useState('loading'); // loading | authenticated | unauthenticated | forbidden
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const res = await adminApi.getSession();
      const account = res.data?.admin || null;
      if (account && ADMIN_PANEL_ROLES.has(account.role)) {
        setAdmin(account);
        setAuthStatus('authenticated');
        return account;
      }
      setAdmin(null);
      setAuthStatus('forbidden');
      return null;
    } catch (err) {
      setAdmin(null);
      if (err?.statusCode === 403) {
        setAuthStatus('forbidden');
      } else {
        setAuthStatus('unauthenticated');
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = useCallback(async ({ email, password }) => {
    const res = await adminApi.login({ email, password });
    const account = res.data?.admin || null;
    setAdmin(account);
    setAuthStatus(account && ADMIN_PANEL_ROLES.has(account.role) ? 'authenticated' : 'forbidden');
    return account;
  }, []);

  const logout = useCallback(async () => {
    try {
      await adminApi.logout();
    } finally {
      setAdmin(null);
      setAuthStatus('unauthenticated');
    }
  }, []);

  const value = useMemo(
    () => ({
      admin,
      loading,
      authStatus,
      isAuthenticated: authStatus === 'authenticated' && Boolean(admin),
      login,
      logout,
      refreshSession,
      getLandingRoute: getAdminLandingRoute,
    }),
    [admin, loading, authStatus, login, logout, refreshSession]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}
