import { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { StoreProvider } from '@/context/StoreContext';
import { AuthProvider } from '@/context/AuthContext';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import StoreLayout from '@/layouts/StoreLayout';
import { AdminAuthProvider, useAdminAuth } from '@/admin/hooks/useAdminAuth';
import { AdminToastProvider } from '@/admin/components/AdminToast';
import AdminProtectedRoute from '@/admin/components/AdminProtectedRoute';

const AdminLayout = lazy(() => import('@/admin/layouts/AdminLayout'));
const AdminLoginPage = lazy(() => import('@/admin/pages/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('@/admin/pages/AdminDashboardPage'));
const AdminOrdersPage = lazy(() => import('@/admin/pages/AdminOrdersPage'));
const AdminProductsPage = lazy(() => import('@/admin/pages/AdminProductsPage'));
const AdminTaxonomyPage = lazy(() => import('@/admin/pages/AdminTaxonomyPage'));
const AdminInventoryPage = lazy(() => import('@/admin/pages/AdminInventoryPage'));
const AdminBatchExpiryPage = lazy(() => import('@/admin/pages/AdminBatchExpiryPage'));
const AdminCustomersPage = lazy(() => import('@/admin/pages/AdminCustomersPage'));
const AdminCouponsPage = lazy(() => import('@/admin/pages/AdminCouponsPage'));
const AdminReviewsPage = lazy(() => import('@/admin/pages/AdminReviewsPage'));
const AdminHomepagePage = lazy(() => import('@/admin/pages/AdminHomepagePage'));
const AdminStockRequestsPage = lazy(() => import('@/admin/pages/AdminStockRequestsPage'));
const AdminReportsPage = lazy(() => import('@/admin/pages/AdminReportsPage'));
const AdminSettingsPage = lazy(() => import('@/admin/pages/AdminSettingsPage'));
const AdminActivityPage = lazy(() => import('@/admin/pages/AdminActivityPage'));
const AdminSuppliersPage = lazy(() => import('@/admin/pages/AdminSuppliersPage'));

const HomePage = lazy(() => import('@/pages/HomePage'));
const ShopAllPage = lazy(() => import('@/pages/ShopAllPage'));
const CategoriesPage = lazy(() => import('@/pages/CategoriesPage'));
const BrandsPage = lazy(() => import('@/pages/BrandsPage'));
const ProductDetailsPage = lazy(() => import('@/pages/ProductDetailsPage'));
const SearchResultsPage = lazy(() => import('@/pages/SearchResultsPage'));
const WishlistPage = lazy(() => import('@/pages/WishlistPage'));
const CartPage = lazy(() => import('@/pages/CartPage'));
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage'));

const LoginPage = lazy(() =>
  import('@/pages/AuthPages').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('@/pages/AuthPages').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('@/pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('@/pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage }))
);
const VerifyEmailPage = lazy(() =>
  import('@/pages/AuthPages').then((m) => ({ default: m.VerifyEmailPage }))
);

const AccountPage = lazy(() =>
  import('@/pages/AccountPages').then((m) => ({ default: m.AccountPage }))
);
const AddressesPage = lazy(() => import('@/pages/AddressesPage'));
const OrdersPage = lazy(() =>
  import('@/pages/AccountPages').then((m) => ({ default: m.OrdersPage }))
);
const OrderDetailsPage = lazy(() =>
  import('@/pages/AccountPages').then((m) => ({ default: m.OrderDetailsPage }))
);

const AboutPage = lazy(() =>
  import('@/pages/InfoPages').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('@/pages/InfoPages').then((m) => ({ default: m.ContactPage }))
);
const FaqPage = lazy(() =>
  import('@/pages/InfoPages').then((m) => ({ default: m.FaqPage }))
);
const ShippingReturnsPage = lazy(() =>
  import('@/pages/InfoPages').then((m) => ({ default: m.ShippingReturnsPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('@/pages/InfoPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = lazy(() =>
  import('@/pages/InfoPages').then((m) => ({ default: m.TermsPage }))
);

function PageFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface-secondary" />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <span className="inline-block rounded-full bg-accent-yellowLight px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-ink-primary">
        404
      </span>
      <h1 className="mt-3 font-heading text-3xl font-bold text-ink-primary">Page Not Found</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        The supplement page you requested could not be found.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex rounded-xl bg-accent-yellow px-5 py-2.5 text-sm font-bold text-ink-primary shadow-sm"
      >
        Return Home
      </Link>
    </div>
  );
}

function AdminIndexRedirect() {
  const { admin, getLandingRoute } = useAdminAuth();
  return <Navigate to={getLandingRoute(admin?.role)} replace />;
}

function AdminRoutesGroup() {
  return (
    <AdminToastProvider>
      <AdminAuthProvider>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="login" element={<AdminLoginPage />} />
            <Route
              path="/"
              element={
                <AdminProtectedRoute allowedRoles={['admin', 'staff', 'inventory_manager']}>
                  <AdminLayout />
                </AdminProtectedRoute>
              }
            >
              <Route index element={<AdminIndexRedirect />} />
              <Route
                path="dashboard"
                element={
                  <AdminProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboardPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="orders"
                element={
                  <AdminProtectedRoute allowedRoles={['admin', 'staff']}>
                    <AdminOrdersPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="products"
                element={
                  <AdminProtectedRoute allowedRoles={['admin', 'inventory_manager']}>
                    <AdminProductsPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="categories-brands"
                element={
                  <AdminProtectedRoute allowedRoles={['admin', 'inventory_manager']}>
                    <AdminTaxonomyPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="inventory"
                element={
                  <AdminProtectedRoute allowedRoles={['admin', 'inventory_manager', 'staff']}>
                    <AdminInventoryPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="batch-expiry"
                element={
                  <AdminProtectedRoute allowedRoles={['admin', 'inventory_manager', 'staff']}>
                    <AdminBatchExpiryPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="suppliers"
                element={
                  <AdminProtectedRoute allowedRoles={['admin', 'inventory_manager', 'staff']}>
                    <AdminSuppliersPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="customers"
                element={
                  <AdminProtectedRoute allowedRoles={['admin', 'staff']}>
                    <AdminCustomersPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="coupons"
                element={
                  <AdminProtectedRoute allowedRoles={['admin']}>
                    <AdminCouponsPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="reviews"
                element={
                  <AdminProtectedRoute allowedRoles={['admin']}>
                    <AdminReviewsPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="homepage"
                element={
                  <AdminProtectedRoute allowedRoles={['admin']}>
                    <AdminHomepagePage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="stock-requests"
                element={
                  <AdminProtectedRoute allowedRoles={['admin', 'inventory_manager']}>
                    <AdminStockRequestsPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="reports"
                element={
                  <AdminProtectedRoute allowedRoles={['admin']}>
                    <AdminReportsPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="settings"
                element={
                  <AdminProtectedRoute allowedRoles={['admin']}>
                    <AdminSettingsPage />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="activity"
                element={
                  <AdminProtectedRoute allowedRoles={['admin']}>
                    <AdminActivityPage />
                  </AdminProtectedRoute>
                }
              />
              <Route path="*" element={<AdminIndexRedirect />} />
            </Route>
          </Routes>
        </Suspense>
      </AdminAuthProvider>
    </AdminToastProvider>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/admin/*" element={<AdminRoutesGroup />} />
              <Route
                path="/*"
                element={
                  <StoreLayout>
                    <Suspense fallback={<PageFallback />}>
                      <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/shop" element={<ShopAllPage />} />
                        <Route path="/categories" element={<CategoriesPage />} />
                        <Route path="/categories/:slug" element={<CategoriesPage />} />
                        <Route path="/brands" element={<BrandsPage />} />
                        <Route path="/brands/:slug" element={<BrandsPage />} />
                        <Route path="/products/:slug" element={<ProductDetailsPage />} />
                        <Route path="/search" element={<SearchResultsPage />} />
                        <Route path="/wishlist" element={<WishlistPage />} />
                        <Route path="/cart" element={<CartPage />} />
                        <Route
                          path="/checkout"
                          element={
                            <ProtectedRoute>
                              <CheckoutPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route path="/login" element={<LoginPage />} />
                        <Route path="/register" element={<RegisterPage />} />
                        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                        <Route path="/reset-password" element={<ResetPasswordPage />} />
                        <Route path="/verify-email" element={<VerifyEmailPage />} />
                        <Route
                          path="/account"
                          element={
                            <ProtectedRoute>
                              <AccountPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/account/addresses"
                          element={
                            <ProtectedRoute>
                              <AddressesPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/account/orders"
                          element={
                            <ProtectedRoute>
                              <OrdersPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/account/orders/:orderNumber"
                          element={
                            <ProtectedRoute>
                              <OrderDetailsPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route path="/about" element={<AboutPage />} />
                        <Route path="/contact" element={<ContactPage />} />
                        <Route path="/faq" element={<FaqPage />} />
                        <Route path="/shipping-returns" element={<ShippingReturnsPage />} />
                        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                        <Route path="/terms" element={<TermsPage />} />
                        <Route path="*" element={<NotFoundPage />} />
                      </Routes>
                    </Suspense>
                  </StoreLayout>
                }
              />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </StoreProvider>
    </MotionConfig>
  );
}
