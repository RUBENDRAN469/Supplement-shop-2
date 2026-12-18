import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { setCsrfCookie } from '../middleware/csrf.middleware.js';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  verifyAccessToken,
} from '../utils/tokenUtils.js';
import {
  getAuthenticatedSessionState,
  loginCustomer,
  logoutCustomer,
  refreshCustomerSession,
  registerCustomer,
  requestCustomerPasswordReset,
  resendCustomerVerification,
  resetCustomerPassword,
  verifyCustomerEmail,
} from '../services/auth.service.js';

export const getCsrf = asyncHandler(async (_req, res) => {
  const csrfToken = setCsrfCookie(res);
  res.status(200).json(new ApiResponse(200, 'CSRF token issued', { csrfToken }));
});

export const postRegister = asyncHandler(async (req, res) => {
  const result = await registerCustomer(req.body, res);
  res.status(201).json(new ApiResponse(201, 'Account created successfully', result));
});

export const postLogin = asyncHandler(async (req, res) => {
  const result = await loginCustomer(req.body, res);
  res.status(200).json(new ApiResponse(200, 'Signed in successfully', result));
});

export const postRefresh = asyncHandler(async (req, res) => {
  const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME];
  const result = await refreshCustomerSession(rawRefresh, res);
  res.status(200).json(new ApiResponse(200, 'Session refreshed', result));
});

export const postLogout = asyncHandler(async (req, res) => {
  let userId = req.user?.id || null;
  if (!userId && req.cookies?.[ACCESS_COOKIE_NAME]) {
    try {
      const decoded = verifyAccessToken(req.cookies[ACCESS_COOKIE_NAME]);
      if (decoded?.sub) userId = decoded.sub;
    } catch {
      // Ignore expired access token during logout cookie clear
    }
  }
  await logoutCustomer(userId, res);
  res.status(200).json(new ApiResponse(200, 'Signed out successfully', { loggedOut: true }));
});

export const getMe = asyncHandler(async (req, res) => {
  const session = await getAuthenticatedSessionState(req.user);
  res.status(200).json(new ApiResponse(200, 'Session retrieved', session));
});

export const postVerifyEmail = asyncHandler(async (req, res) => {
  const user = await verifyCustomerEmail(req.body.token);
  res.status(200).json(new ApiResponse(200, 'Email verified successfully', { user }));
});

export const postResendVerification = asyncHandler(async (req, res) => {
  const result = await resendCustomerVerification(req.user.id);
  const message = result.alreadyVerified
    ? 'Your email address is already verified.'
    : result.verificationEmailSent
      ? 'Verification link sent to your email address.'
      : 'Email delivery is currently unavailable because SMTP credentials are not configured on the server.';
  res.status(200).json(new ApiResponse(200, message, result));
});

export const postForgotPassword = asyncHandler(async (req, res) => {
  const result = await requestCustomerPasswordReset(req.body.email);
  const message = result.emailServiceConfigured
    ? 'If an account with that email exists, password reset instructions have been sent.'
    : 'Password reset request recorded, but outbound email delivery is unavailable because SMTP credentials are not configured on this server.';
  res.status(200).json(new ApiResponse(200, message, result));
});

export const postResetPassword = asyncHandler(async (req, res) => {
  const result = await resetCustomerPassword(req.body, res);
  res.status(200).json(
    new ApiResponse(200, 'Password reset successfully. Please sign in with your new password.', result)
  );
});
