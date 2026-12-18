import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MailCheck, ShieldAlert } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '@/hooks/useAuth';
import {
  requestPasswordReset,
  submitPasswordReset,
  verifyCustomerEmail,
} from '@/services/authService';
import PasswordStrengthMeter from '@/components/auth/PasswordStrengthMeter';
import { evaluatePasswordStrength } from '@/utils/passwordStrength';
import { Alert, Badge, Button, Card, Input, PasswordInput } from '@/components/ui';

const MotionDiv = motion.div;

export function LoginPage() {
  const { isAuthenticated, authLoading, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefersReducedMotion = useReducedMotion();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const redirectParam = searchParams.get('redirect');
  const isSafeLocalRedirect =
    typeof redirectParam === 'string' &&
    redirectParam.startsWith('/') &&
    !redirectParam.startsWith('//') &&
    !redirectParam.includes('\\') &&
    !/[\t\r\n]/.test(redirectParam);
  const destination = isSafeLocalRedirect ? redirectParam : '/account';

  if (!authLoading && isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <MotionDiv
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
      >
        <Card className="rounded-3xl p-8">
          <Badge variant="soft">Customer Access</Badge>
          <h1 className="mt-2 font-heading text-2xl font-bold text-ink-primary">Sign In</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Access your saved addresses, synced wishlist, cart, and account settings.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              required
              label="Email Address"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <PasswordInput
              required
              label="Password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            {error && <Alert variant="error">{error}</Alert>}

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>

          <div className="mt-6 flex items-center justify-between text-xs font-medium text-ink-secondary">
            <Link to="/forgot-password" className="underline hover:text-ink-primary">
              Forgot password?
            </Link>
            <Link to="/register" className="font-bold text-ink-primary hover:text-[#B45309]">
              Create account →
            </Link>
          </div>
        </Card>
      </MotionDiv>
    </div>
  );
}

export function RegisterPage() {
  const { isAuthenticated, authLoading, register } = useAuth();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!authLoading && isAuthenticated) {
    return <Navigate to="/account" replace />;
  }

  const strength = evaluatePasswordStrength(form.password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!strength.isStrong) {
      setError('Please create a strong password meeting all criteria below.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      });
      navigate('/account', {
        replace: true,
        state: {
          justRegistered: true,
          verificationEmailSent: data?.verificationEmailSent,
          emailServiceConfigured: data?.emailServiceConfigured,
        },
      });
    } catch (err) {
      const firstIssue = err?.errors?.[0]?.message;
      setError(firstIssue || err?.message || 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <MotionDiv
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
      >
        <Card className="rounded-3xl p-8">
          <Badge variant="yellow">New Customer</Badge>
          <h1 className="mt-2 font-heading text-2xl font-bold text-ink-primary">Create Account</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Register to save delivery addresses and sync your cart and wishlist.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              required
              label="Full Name"
              type="text"
              minLength={2}
              autoComplete="name"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
            <Input
              required
              label="Email Address"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            />
            <Input
              label="Mobile Number (Optional)"
              type="tel"
              pattern="[6-9][0-9]{9}"
              placeholder="10-digit Indian mobile"
              autoComplete="tel"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />

            <PasswordInput
              required
              label="Password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
            />

            {form.password.length > 0 && <PasswordStrengthMeter password={form.password} />}

            <PasswordInput
              required
              label="Confirm Password"
              autoComplete="new-password"
              error={
                form.confirmPassword && form.password !== form.confirmPassword
                  ? 'Passwords do not match'
                  : ''
              }
              value={form.confirmPassword}
              onChange={(e) => setForm((p) => ({ ...p, confirmPassword: e.target.value }))}
            />

            {error && <Alert variant="error">{error}</Alert>}

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? 'Creating Account...' : 'Create Account'}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-ink-secondary">
            Already registered?{' '}
            <Link to="/login" className="font-bold text-ink-primary underline">
              Sign in
            </Link>
          </p>
        </Card>
      </MotionDiv>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [responseInfo, setResponseInfo] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResponseInfo(null);
    setSubmitting(true);
    try {
      const res = await requestPasswordReset(email.trim());
      setResponseInfo({
        message: res.message,
        emailServiceConfigured: res.data?.emailServiceConfigured,
      });
    } catch (err) {
      setError(err?.message || 'Unable to process password reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Card className="rounded-3xl p-8">
        <Badge variant="soft">Account Recovery</Badge>
        <h1 className="mt-2 font-heading text-2xl font-bold text-ink-primary">Forgot Password</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Enter your registered email address to request a password reset link.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            required
            label="Email Address"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          {error && <Alert variant="error">{error}</Alert>}

          {responseInfo && (
            <Alert variant={responseInfo.emailServiceConfigured ? 'success' : 'warning'}>
              {responseInfo.message}
            </Alert>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? 'Sending Request...' : 'Request Reset Link'}
          </Button>
        </form>

        <div className="mt-6 flex items-center justify-between text-xs text-ink-secondary">
          <Link to="/login" className="font-semibold underline hover:text-ink-primary">
            ← Back to Sign In
          </Link>
          <Link to="/reset-password" className="font-semibold underline hover:text-ink-primary">
            Have a reset token?
          </Link>
        </div>
      </Card>
    </div>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [token, setToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const strength = evaluatePasswordStrength(newPassword);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!token.trim()) {
      setError('A valid password reset token is required.');
      return;
    }
    if (!strength.isStrong) {
      setError('Please choose a stronger password meeting all criteria.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await submitPasswordReset({ token: token.trim(), newPassword });
      setDone(true);
      window.setTimeout(() => navigate('/login', { replace: true }), 1800);
    } catch (err) {
      const firstIssue = err?.errors?.[0]?.message;
      setError(firstIssue || err?.message || 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Card className="rounded-3xl p-8">
        <Badge variant="yellow">Password Reset</Badge>
        <h1 className="mt-2 font-heading text-2xl font-bold text-ink-primary">
          Set New Password
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Choose a strong new password for your customer account.
        </p>

        {done ? (
          <Alert variant="success" className="mt-6">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Password updated! Redirecting you to Sign In...</span>
            </div>
          </Alert>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {!searchParams.get('token') && (
              <Input
                required
                label="Reset Token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste the reset token from your email"
              />
            )}

            <PasswordInput
              required
              label="New Password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />

            {newPassword.length > 0 && <PasswordStrengthMeter password={newPassword} />}

            <PasswordInput
              required
              label="Confirm New Password"
              autoComplete="new-password"
              error={
                confirmPassword && newPassword !== confirmPassword ? 'Passwords do not match' : ''
              }
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />

            {error && <Alert variant="error">{error}</Alert>}

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? 'Updating Password...' : 'Reset Password'}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const { refreshSession } = useAuth();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [status, setStatus] = useState(initialToken ? 'verifying' : 'idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!initialToken) return;
    let active = true;
    setStatus('verifying');
    verifyCustomerEmail(initialToken)
      .then(() => {
        if (!active) return;
        setStatus('success');
        setMessage('Your email address has been verified.');
        refreshSession().catch(() => {});
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(err?.message || 'Verification link is invalid or expired.');
      });
    return () => {
      active = false;
    };
  }, [initialToken, refreshSession]);

  const handleManualVerify = async (e) => {
    e.preventDefault();
    if (!token.trim()) return;
    setStatus('verifying');
    setMessage('');
    try {
      await verifyCustomerEmail(token.trim());
      setStatus('success');
      setMessage('Your email address has been verified.');
      refreshSession().catch(() => {});
    } catch (err) {
      setStatus('error');
      setMessage(err?.message || 'Verification link is invalid or expired.');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Card className="rounded-3xl p-8">
        <Badge variant="soft">Email Verification</Badge>
        <h1 className="mt-2 font-heading text-2xl font-bold text-ink-primary">
          Verify Email Address
        </h1>

        {status === 'verifying' && (
          <Alert variant="info" className="mt-6">
            Verifying your email token...
          </Alert>
        )}

        {status === 'success' && (
          <div className="mt-6 space-y-4">
            <Alert variant="success">
              <div className="flex items-center gap-2">
                <MailCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{message}</span>
              </div>
            </Alert>
            <Button to="/account" variant="primary" size="lg" className="w-full">
              Go to My Account
            </Button>
          </div>
        )}

        {status === 'error' && (
          <Alert variant="error" className="mt-6">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{message}</span>
            </div>
          </Alert>
        )}

        {status !== 'success' && !initialToken && (
          <form onSubmit={handleManualVerify} className="mt-6 space-y-4">
            <Input
              required
              label="Verification Token"
              type="text"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste token from your verification email"
            />
            <Button type="submit" size="lg" className="w-full">
              Verify Email
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
