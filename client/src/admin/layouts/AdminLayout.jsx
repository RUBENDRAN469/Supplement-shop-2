import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  BellRing,
  Boxes,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Settings,
  ShoppingBag,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { useAdminToast } from '../components/AdminToast';

const MotionAside = motion.aside;

const SIDEBAR_MODULES = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard, roles: ['admin'] },
  { label: 'Orders', to: '/admin/orders', icon: ShoppingBag, roles: ['admin', 'staff'] },
  { label: 'Products', to: '/admin/products', icon: Package, roles: ['admin', 'inventory_manager'] },
  { label: 'Categories & Brands', to: '/admin/categories-brands', icon: Award, roles: ['admin', 'inventory_manager'] },
  { label: 'Inventory', to: '/admin/inventory', icon: Boxes, roles: ['admin', 'inventory_manager', 'staff'] },
  { label: 'Batch & Expiry', to: '/admin/batch-expiry', icon: CalendarClock, roles: ['admin', 'inventory_manager', 'staff'] },
  { label: 'Suppliers & POs', to: '/admin/suppliers', icon: ClipboardList, roles: ['admin', 'inventory_manager', 'staff'] },
  { label: 'Customers & Support', to: '/admin/customers', icon: Users, roles: ['admin', 'staff'] },
  { label: 'Coupons', to: '/admin/coupons', icon: Tag, roles: ['admin'] },
  { label: 'Reviews', to: '/admin/reviews', icon: MessageSquare, roles: ['admin'] },
  { label: 'Homepage Manager', to: '/admin/homepage', icon: LayoutTemplate, roles: ['admin'] },
  { label: 'Back-in-Stock Requests', to: '/admin/stock-requests', icon: BellRing, roles: ['admin', 'inventory_manager'] },
  { label: 'Reports', to: '/admin/reports', icon: BarChart3, roles: ['admin'] },
  { label: 'Store Settings', to: '/admin/settings', icon: Settings, roles: ['admin'] },
  { label: 'Admin Activity', to: '/admin/activity', icon: Activity, roles: ['admin'] },
];

const ROLE_DISPLAY_NAMES = {
  admin: 'Admin',
  staff: 'Staff',
  inventory_manager: 'Inventory Manager',
};

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { admin, logout, getLandingRoute } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const navigate = useNavigate();

  const currentRole = admin?.role || 'customer';
  const visibleModules = SIDEBAR_MODULES.filter((item) => item.roles.includes(currentRole));
  const homeLink = getLandingRoute(currentRole);

  const handleLogout = async () => {
    await logout();
    pushToast({ title: 'Signed out', message: 'You have left the Aurea Nutrition Admin Console.', type: 'info' });
    navigate('/admin/login', { replace: true });
  };

  const renderSidebarLinks = (isCollapsed) => (
    <nav aria-label="Admin sidebar navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {visibleModules.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-accent-yellow font-bold text-ink-primary shadow-sm'
                  : 'text-[#D4D4D4] hover:bg-white/10 hover:text-surface-primary'
              }`
            }
            title={isCollapsed ? item.label : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        );
      })}

      <div className="my-3 border-t border-white/10 pt-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/15 hover:text-red-200"
          title={isCollapsed ? 'Logout' : undefined}
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!isCollapsed && <span>Logout</span>}
        </button>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-surface-secondary text-ink-primary">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col bg-surface-dark text-surface-primary transition-all duration-200 lg:flex ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <Link to={homeLink} className="flex items-center gap-2.5 overflow-hidden">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-yellow font-heading text-sm font-extrabold text-ink-primary">
              AN
            </span>
            {!collapsed && (
              <div className="leading-tight">
                <span className="block font-heading text-sm font-bold tracking-tight text-surface-primary">
                  Aurea Admin
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-widest text-accent-yellow">
                  Operations
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg p-1.5 text-[#A3A3A3] hover:bg-white/10 hover:text-surface-primary"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {renderSidebarLinks(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <MotionAside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-surface-dark text-surface-primary shadow-xl"
            >
              <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
                <span className="font-heading text-base font-bold text-accent-yellow">
                  Aurea Nutrition Admin
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1.5 text-[#D4D4D4] hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderSidebarLinks(false)}
            </MotionAside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-surface-primary px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line text-ink-primary hover:bg-surface-secondary lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 rounded-full border border-accent-yellowSoft bg-accent-yellowLight px-3 py-1 text-xs font-semibold text-ink-primary sm:inline-flex">
              <AlertTriangle className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
              Razorpay Test Mode Active
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface-primary px-3 py-1.5 text-xs font-bold text-ink-primary transition-colors hover:border-ink-primary hover:bg-surface-secondary"
            >
              Storefront
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>

            <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-secondary px-3 py-1.5">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface-dark text-[11px] font-bold text-accent-yellow">
                {(admin?.name || 'A').charAt(0).toUpperCase()}
              </span>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-bold leading-none text-ink-primary">
                  {admin?.name}{' '}
                  <span className="ml-1 rounded bg-accent-yellow px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-ink-primary">
                    {ROLE_DISPLAY_NAMES[currentRole] || currentRole}
                  </span>
                </p>
                <p className="mt-0.5 text-[10px] text-ink-secondary">{admin?.email}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1400px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
