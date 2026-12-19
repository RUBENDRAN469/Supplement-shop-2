import { Router } from 'express';
import {
  getCheckout,
  getOrderDetails,
  getOrderInvoice,
  getOrders,
  postBuyAgainOrder,
  postCancelOrder,
  postCheckoutOrder,
  postRazorpayFailure,
  postRazorpayWebhook,
  postReturnOrder,
  postValidateCoupon,
  postVerifyRazorpay,
} from '../controllers/checkout.controller.js';
import { publicCouponValidateSchema } from '../admin/validators/admin.validator.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  cancelOrderBodySchema,
  createCheckoutOrderSchema,
  orderListQuerySchema,
  orderNumberParamSchema,
  recordRazorpayFailureSchema,
  returnOrderBodySchema,
  verifyRazorpayPaymentSchema,
} from '../validators/checkout.validator.js';

const router = Router();

// Public server-to-server webhook verified strictly via x-razorpay-signature
router.post('/webhooks/razorpay', postRazorpayWebhook);

// Customer Checkout & Payment endpoints
router.get('/checkout/summary', requireAuth, getCheckout);
router.post(
  '/checkout/validate-coupon',
  requireAuth,
  verifyCsrf,
  validateRequest({ body: publicCouponValidateSchema }),
  postValidateCoupon
);
router.post(
  '/checkout/orders',
  requireAuth,
  verifyCsrf,
  validateRequest({ body: createCheckoutOrderSchema }),
  postCheckoutOrder
);
router.post(
  '/payments/razorpay/verify',
  requireAuth,
  verifyCsrf,
  validateRequest({ body: verifyRazorpayPaymentSchema }),
  postVerifyRazorpay
);
router.post(
  '/payments/razorpay/failure',
  requireAuth,
  verifyCsrf,
  validateRequest({ body: recordRazorpayFailureSchema }),
  postRazorpayFailure
);

// Customer Order history & management (ownership verified)
router.get(
  '/orders',
  requireAuth,
  validateRequest({ query: orderListQuerySchema }),
  getOrders
);
router.get(
  '/orders/:orderNumber',
  requireAuth,
  validateRequest({ params: orderNumberParamSchema }),
  getOrderDetails
);
router.get(
  '/orders/:orderNumber/invoice',
  requireAuth,
  validateRequest({ params: orderNumberParamSchema }),
  getOrderInvoice
);
router.post(
  '/orders/:orderNumber/cancel',
  requireAuth,
  verifyCsrf,
  validateRequest({ params: orderNumberParamSchema, body: cancelOrderBodySchema }),
  postCancelOrder
);
router.post(
  '/orders/:orderNumber/return-request',
  requireAuth,
  verifyCsrf,
  validateRequest({ params: orderNumberParamSchema, body: returnOrderBodySchema }),
  postReturnOrder
);
router.post(
  '/orders/:orderNumber/buy-again',
  requireAuth,
  verifyCsrf,
  validateRequest({ params: orderNumberParamSchema }),
  postBuyAgainOrder
);

export default router;
