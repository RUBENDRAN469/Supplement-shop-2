import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut, ShieldAlert } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { logoutCustomer } from '@/services/authService';

const MotionDiv = motion.div;

const ROLE_LABELS = {
  customer: 'Customer Account',
  admin: 'Admin',
  staff: 'Staff (Orders Only)',
  inventory_manager: 'Inventory Manager',
};

export default function AdminAccessDeniedPage({ currentRole = 'customer', requiredRoles = ['admin'] }) {
  const { admin, logout, getLandingRoute } = useAdminAuth();
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();

  const homePath =
    currentRole === 'customer' ? '/' : getLandingRoute(admin?.role || currentRole);
  const homeLabel =
    currentRole === 'customer'
      ? 'Return to Storefront'
      : `Go to ${ROLE_LABELS[currentRole] || 'Allowed'} Workspace`;

  const handleSwitchAccount = async () => {
    try {
      if (admin) {
        await logout();
      } else {
        await logoutCustomer();
      }
    } catch {
      // Ignore logout network error before redirecting to login
    }
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-secondary px-4 py-12">
      <MotionDiv
        initial={prefersReduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="w-full max-w-lg rounded-3xl border border-line bg-surface-primary p-8 text-center shadow-sm"
      >
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-red-200 bg-red-50 text-red-700">
          <ShieldAlert className="h-7 w-7" aria-hidden="true" />
        </div>

        <span className="mt-4 inline-block rounded-full bg-surface-dark px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-accent-yellow">
          403 · Access Denied
        </span>

        <h1 className="mt-3 font-heading text-2xl font-bold text-ink-primary">
          Insufficient Permissions
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          {currentRole === 'customer'
            ? 'Customer accounts do not have permission to view or operate the Aurea Nutrition Admin Console.'
            : `Your signed-in role (${ROLE_LABELS[currentRole] || currentRole}) does not permit access to this module.`}
        </p>

        <div className="mt-5 rounded-2xl border border-line bg-surface-secondary p-4 text-left text-xs">
          <p className="font-semibold text-ink-primary">
            Current role:{' '}
            <span className="font-mono font-bold text-ink-primary">
              {ROLE_LABELS[currentRole] || currentRole}
            </span>
          </p>
          <p className="mt-1 text-ink-secondary">
            Required role(s):{' '}
            <span className="font-mono font-semibold">
              {requiredRoles.map((r) => ROLE_LABELS[r] || r).join(', ')}
            </span>
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            to={homePath}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent-yellow px-5 py-2.5 text-xs font-bold text-ink-primary shadow-sm hover:bg-[#CA9A06]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {homeLabel}
          </Link>

          <button
            type="button"
            onClick={handleSwitchAccount}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-primary px-5 py-2.5 text-xs font-bold text-ink-primary hover:border-ink-primary hover:bg-surface-secondary"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Switch Account
          </button>
        </div>
      </MotionDiv>
    </div>
  );
}
