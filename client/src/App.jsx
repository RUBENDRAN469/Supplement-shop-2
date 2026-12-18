import { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { StoreProvider } from '@/context/StoreContext';
import { AuthProvider } from '@/context/AuthContext';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import StoreLayout from '@/layouts/StoreLayout';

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

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <AuthProvider>
          <BrowserRouter>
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
          </BrowserRouter>
        </AuthProvider>
      </StoreProvider>
    </MotionConfig>
  );
}
