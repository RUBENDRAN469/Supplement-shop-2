import { Router } from 'express';
import {
  getCsrf,
  getMe,
  postForgotPassword,
  postLogin,
  postLogout,
  postRefresh,
  postRegister,
  postResendVerification,
  postResetPassword,
  postVerifyEmail,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  forgotPasswordBodySchema,
  loginBodySchema,
  registerBodySchema,
  resetPasswordBodySchema,
  verifyEmailBodySchema,
} from '../validators/auth.validator.js';

const router = Router();

router.get('/csrf-token', getCsrf);
router.post(
  '/register',
  authLimiter,
  validateRequest({ body: registerBodySchema }),
  postRegister
);
router.post('/login', authLimiter, validateRequest({ body: loginBodySchema }), postLogin);
router.post('/refresh', postRefresh);
router.post('/logout', verifyCsrf, postLogout);
router.get('/me', requireAuth, getMe);
router.post(
  '/verify-email',
  authLimiter,
  validateRequest({ body: verifyEmailBodySchema }),
  postVerifyEmail
);
router.post(
  '/resend-verification',
  authLimiter,
  requireAuth,
  verifyCsrf,
  postResendVerification
);
router.post(
  '/forgot-password',
  authLimiter,
  validateRequest({ body: forgotPasswordBodySchema }),
  postForgotPassword
);
router.post(
  '/reset-password',
  authLimiter,
  validateRequest({ body: resetPasswordBodySchema }),
  postResetPassword
);

export default router;
