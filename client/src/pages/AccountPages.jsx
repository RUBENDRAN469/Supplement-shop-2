import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Heart,
  KeyRound,
  LogOut,
  MailWarning,
  MapPin,
  Package,
  Settings,
  User,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useStore } from '@/hooks/useStore';
import {
  changeCustomerPassword,
  resendVerificationEmail,
  updateCustomerProfile,
} from '@/services/authService';
import PasswordStrengthMeter from '@/components/auth/PasswordStrengthMeter';
import { evaluatePasswordStrength } from '@/utils/passwordStrength';
import { Alert, Badge, Button, Card, Input, PasswordInput } from '@/components/ui';
import OrdersPage from '@/pages/OrdersPage';
import OrderDetailsPage from '@/pages/OrderDetailsPage';

export function AccountPage() {
  const { user, logout, updateUser, syncNotices, clearSyncNotices } = useAuth();
  const { wishlistCount } = useStore();
  const location = useLocation();
  const navigate = useNavigate();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState(null);

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState(null);

  const [verifyFeedback, setVerifyFeedback] = useState(null);
  const [resendingVerify, setResendingVerify] = useState(false);

  useEffect(() => {
    setProfileForm({ name: user?.name || '', phone: user?.phone || '' });
  }, [user?.name, user?.phone]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileFeedback(null);
    try {
      const updated = await updateCustomerProfile({
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
      });
      updateUser(updated);
      setProfileFeedback({ type: 'success', message: 'Profile information updated.' });
    } catch (err) {
      const firstIssue = err?.errors?.[0]?.message;
      setProfileFeedback({
        type: 'error',
        message: firstIssue || err?.message || 'Unable to update profile.',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwdFeedback(null);

    const strength = evaluatePasswordStrength(pwdForm.newPassword);
    if (!strength.isStrong) {
      setPwdFeedback({
        type: 'error',
        message: 'New password does not meet all security criteria.',
      });
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdFeedback({ type: 'error', message: 'New passwords do not match.' });
      return;
    }

    setPwdSaving(true);
    try {
      await changeCustomerPassword({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwdFeedback({ type: 'success', message: 'Password updated successfully.' });
    } catch (err) {
      const firstIssue = err?.errors?.[0]?.message;
      setPwdFeedback({
        type: 'error',
        message: firstIssue || err?.message || 'Could not update password.',
      });
    } finally {
      setPwdSaving(false);
    }
  };

  const handleResendVerification = async () => {
    setResendingVerify(true);
    setVerifyFeedback(null);
    try {
      const res = await resendVerificationEmail();
      setVerifyFeedback({
        type: res.data?.verificationEmailSent ? 'success' : 'warning',
        message: res.message,
      });
    } catch (err) {
      setVerifyFeedback({
        type: 'error',
        message: err?.message || 'Unable to send verification link right now.',
      });
    } finally {
      setResendingVerify(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const regState = location.state;
  const createdDateText = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Profile Overview Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <Badge variant="soft">Customer Dashboard</Badge>
          <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
            Welcome, {user?.name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
            <span>{user?.email}</span>
            {user?.phone && (
              <>
                <span>·</span>
                <span>+91 {user.phone}</span>
              </>
            )}
            {createdDateText && (
              <>
                <span>·</span>
                <span>Member since {createdDateText}</span>
              </>
            )}
            <span>·</span>
            {user?.isEmailVerified ? (
              <Badge variant="yellow">
                <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                Email Verified
              </Badge>
            ) : (
              <Badge variant="neutral">Email Unverified</Badge>
            )}
          </div>
        </div>

        <Button type="button" variant="outline" size="md" onClick={handleLogout}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign Out
        </Button>
      </div>

      {/* Registration / Sync Notices */}
      {regState?.justRegistered && (
        <Alert variant="success" className="mt-6">
          Welcome to Aurea Nutrition! Your account has been created
          {regState.verificationEmailSent
            ? ' and a verification email has been sent.'
            : ' (SMTP email verification is pending server mail configuration).'}
        </Alert>
      )}

      {syncNotices.length > 0 && (
        <Alert variant="warning" title="Cart & Wishlist Sync Update" className="mt-6">
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {syncNotices.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={clearSyncNotices}
            className="mt-2 text-xs font-bold underline"
          >
            Dismiss Notice
          </button>
        </Alert>
      )}

      {!user?.isEmailVerified && (
        <Alert variant="info" title="Verify your email address" className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="inline-flex items-center gap-2">
              <MailWarning className="h-4 w-4 shrink-0" aria-hidden="true" />
              Confirming your email keeps order updates and password recovery active.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={resendingVerify}
              onClick={handleResendVerification}
            >
              {resendingVerify ? 'Sending...' : 'Send Verification Email'}
            </Button>
          </div>
          {verifyFeedback && (
            <p className="mt-2 text-xs font-semibold text-ink-primary">{verifyFeedback.message}</p>
          )}
        </Alert>
      )}

      {/* Quick Account Navigation Cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/account/orders"
          className="flex items-start gap-3.5 rounded-2xl border border-line bg-surface-primary p-5 shadow-sm transition-all hover:border-accent-yellow hover:shadow-md"
        >
          <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-yellow text-ink-primary">
            <Package className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading text-sm font-bold text-ink-primary">My Orders</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Invoices, timelines, returns, and re-orders.
            </p>
          </div>
        </Link>

        <Link
          to="/account/addresses"
          className="flex items-start gap-3.5 rounded-2xl border border-line bg-surface-primary p-5 shadow-sm transition-all hover:border-accent-yellow hover:shadow-md"
        >
          <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-yellow text-ink-primary">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading text-sm font-bold text-ink-primary">Saved Addresses</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Add, edit, or set default delivery addresses.
            </p>
          </div>
        </Link>

        <Link
          to="/wishlist"
          className="flex items-start gap-3.5 rounded-2xl border border-line bg-surface-primary p-5 shadow-sm transition-all hover:border-accent-yellow hover:shadow-md"
        >
          <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-yellow text-ink-primary">
            <Heart className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading text-sm font-bold text-ink-primary">
              Wishlist ({wishlistCount})
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Move saved supplements directly into your cart.
            </p>
          </div>
        </Link>

        <a
          href="#account-settings"
          className="flex items-start gap-3.5 rounded-2xl border border-line bg-surface-primary p-5 shadow-sm transition-all hover:border-accent-yellow hover:shadow-md"
        >
          <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-yellow text-ink-primary">
            <Settings className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading text-sm font-bold text-ink-primary">Account Settings</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Update contact details or change password below.
            </p>
          </div>
        </a>
      </div>

      {/* Account Settings: Profile & Password Forms */}
      <div id="account-settings" className="mt-8 grid gap-8 scroll-mt-24 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold text-ink-primary">Profile Details</h2>
          </div>

          <form onSubmit={handleProfileSave} className="mt-5 space-y-4">
            <Input label="Email Address" type="email" value={user?.email || ''} disabled />
            <Input
              required
              label="Full Name"
              type="text"
              minLength={2}
              value={profileForm.name}
              onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
            />
            <Input
              label="Mobile Number (10 digits)"
              type="tel"
              pattern="[6-9][0-9]{9}"
              placeholder="9876543210"
              value={profileForm.phone}
              onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
            />

            {profileFeedback && (
              <Alert variant={profileFeedback.type}>{profileFeedback.message}</Alert>
            )}

            <Button type="submit" variant="primary" size="md" disabled={profileSaving}>
              {profileSaving ? 'Saving Profile...' : 'Save Changes'}
            </Button>
          </form>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold text-ink-primary">Change Password</h2>
          </div>

          <form onSubmit={handlePasswordChange} className="mt-5 space-y-4">
            <PasswordInput
              required
              label="Current Password"
              autoComplete="current-password"
              value={pwdForm.currentPassword}
              onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
            />

            <PasswordInput
              required
              label="New Password"
              autoComplete="new-password"
              value={pwdForm.newPassword}
              onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
            />

            {pwdForm.newPassword.length > 0 && (
              <PasswordStrengthMeter password={pwdForm.newPassword} />
            )}

            <PasswordInput
              required
              label="Confirm New Password"
              autoComplete="new-password"
              error={
                pwdForm.confirmPassword && pwdForm.newPassword !== pwdForm.confirmPassword
                  ? 'Passwords do not match'
                  : ''
              }
              value={pwdForm.confirmPassword}
              onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))}
            />

            {pwdFeedback && <Alert variant={pwdFeedback.type}>{pwdFeedback.message}</Alert>}

            <Button type="submit" variant="secondary" size="md" disabled={pwdSaving}>
              {pwdSaving ? 'Updating Password...' : 'Update Password'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

export { OrdersPage, OrderDetailsPage };
