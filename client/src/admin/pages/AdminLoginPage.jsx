import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { useAdminToast } from '../components/AdminToast';

const MotionDiv = motion.div;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AdminLoginPage() {
  const { admin, isAuthenticated, authStatus, loading, login, getLandingRoute } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReduced = useReducedMotion();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!loading && isAuthenticated && admin) {
    const params = new URLSearchParams(location.search);
    const requestedRedirect = params.get('redirect');
    const safeDestination =
      requestedRedirect && requestedRedirect.startsWith('/admin')
        ? requestedRedirect
        : getLandingRoute(admin.role);
    return <Navigate to={safeDestination} replace />;
  }

  const validateForm = () => {
    const nextErrors = { email: '', password: '' };
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid work email address.';
    }
    if (!password || password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }
    setFieldErrors(nextErrors);
    return !nextErrors.email && !nextErrors.password;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const signedInAdmin = await login({ email: email.trim(), password });
      const landing = getLandingRoute(signedInAdmin?.role);
      setSuccessMsg('Authentication verified. Opening your workspace...');
      pushToast({
        title: 'Signed in',
        message: `Authenticated as ${signedInAdmin?.name || 'Admin'} (${signedInAdmin?.role}).`,
      });
      const params = new URLSearchParams(location.search);
      const requestedRedirect = params.get('redirect');
      const target =
        requestedRedirect && requestedRedirect.startsWith('/admin') ? requestedRedirect : landing;
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid credentials or insufficient access permissions.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-surface-secondary px-4 py-12 sm:px-6">
      <MotionDiv
        initial={prefersReduced ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mx-auto w-full max-w-md rounded-3xl border border-line bg-surface-primary p-7 shadow-sm sm:p-9"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent-yellow font-heading text-sm font-extrabold text-ink-primary">
              AN
            </span>
            <div>
              <p className="font-heading text-base font-bold text-ink-primary">Aurea Nutrition</p>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-secondary">
                Admin Portal
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-dark px-2.5 py-1 text-[11px] font-bold text-accent-yellow">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Protected
          </span>
        </div>

        <h1 className="mt-6 font-heading text-2xl font-bold text-ink-primary">
          Administrator Sign In
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Authorized access for Store Administrators, Order Staff, and Inventory Managers.
        </p>

        {authStatus === 'forbidden' && !error && (
          <div
            role="status"
            className="mt-5 rounded-xl border border-amber-200 bg-accent-yellowLight px-4 py-3 text-xs font-semibold text-ink-primary"
          >
            Your active storefront customer session does not grant admin access. Sign in with an authorized staff or admin account.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
          >
            {error}
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-bold uppercase tracking-wider text-ink-primary"
            >
              Work Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: '' }));
              }}
              placeholder="name@aureanutrition.in"
              aria-invalid={Boolean(fieldErrors.email)}
              className="mt-1.5 w-full rounded-xl border border-line bg-surface-primary px-3.5 py-2.5 text-sm text-ink-primary outline-none transition-colors focus:border-ink-primary"
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="admin-password"
                className="block text-xs font-bold uppercase tracking-wider text-ink-primary"
              >
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-ink-secondary hover:text-ink-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative mt-1.5">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: '' }));
                }}
                placeholder="Enter password"
                aria-invalid={Boolean(fieldErrors.password)}
                className="w-full rounded-xl border border-line bg-surface-primary px-3.5 py-2.5 pr-10 text-sm text-ink-primary outline-none transition-colors focus:border-ink-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-secondary hover:text-ink-primary"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.password}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent-yellow px-4 py-3 text-sm font-bold text-ink-primary shadow-sm transition-colors hover:bg-[#CA9A06] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Verifying Session...</span>
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>Sign In to Dashboard</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-line pt-4 text-center">
          <Link to="/" className="text-xs font-semibold text-ink-secondary hover:text-ink-primary">
            Return to Customer Storefront
          </Link>
        </div>
      </MotionDiv>
    </div>
  );
}
