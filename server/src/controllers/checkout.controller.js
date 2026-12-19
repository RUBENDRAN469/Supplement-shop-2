import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  buyAgainFromOrder,
  cancelCustomerOrder,
  createCheckoutOrder,
  getCheckoutSummary,
  getCustomerOrderDetailWithEligibility,
  getOrderInvoicePayload,
  listCustomerOrders,
  processRazorpayWebhook,
  recordRazorpayFailure,
  requestCustomerOrderReturn,
  verifyRazorpayPayment,
} from '../services/order.service.js';
import { validateCouponForSubtotal } from '../admin/services/adminOperations.service.js';

export const getCheckout = asyncHandler(async (req, res) => {
  const summary = await getCheckoutSummary(req.user.id);
  res.status(200).json(new ApiResponse(200, 'Checkout summary retrieved', summary));
});

export const postCheckoutOrder = asyncHandler(async (req, res) => {
  const result = await createCheckoutOrder(req.user.id, req.body);
  res.status(result.idempotentReplay ? 200 : 201).json(
    new ApiResponse(result.idempotentReplay ? 200 : 201, result.message, result)
  );
});

export const postVerifyRazorpay = asyncHandler(async (req, res) => {
  const result = await verifyRazorpayPayment(req.user.id, req.body);
  res
    .status(200)
    .json(new ApiResponse(200, 'Payment signature verified and order confirmed', result));
});

export const postValidateCoupon = asyncHandler(async (req, res) => {
  const couponResult = await validateCouponForSubtotal(req.body);
  res.status(200).json(new ApiResponse(200, 'Coupon applied successfully', couponResult));
});

export const postRazorpayFailure = asyncHandler(async (req, res) => {
  const result = await recordRazorpayFailure(req.user.id, req.body);
  res.status(200).json(new ApiResponse(200, 'Payment failure recorded', result));
});

export const postRazorpayWebhook = asyncHandler(async (req, res) => {
  const result = await processRazorpayWebhook({
    rawBody: req.rawBody,
    signature: req.get('x-razorpay-signature'),
    eventId: req.get('x-razorpay-event-id'),
    body: req.body,
  });
  res.status(200).json(new ApiResponse(200, 'Webhook acknowledged', result));
});

export const getOrders = asyncHandler(async (req, res) => {
  const result = await listCustomerOrders(req.user.id, req.query);
  res
    .status(200)
    .json(new ApiResponse(200, 'Orders retrieved', { orders: result.orders }, result.pagination));
});

export const getOrderDetails = asyncHandler(async (req, res) => {
  const detail = await getCustomerOrderDetailWithEligibility(req.user.id, req.params.orderNumber);
  res.status(200).json(new ApiResponse(200, 'Order details retrieved', detail));
});

export const postCancelOrder = asyncHandler(async (req, res) => {
  const result = await cancelCustomerOrder(req.user.id, req.params.orderNumber, req.body);
  res.status(200).json(new ApiResponse(200, result.message, result));
});

export const postReturnOrder = asyncHandler(async (req, res) => {
  const result = await requestCustomerOrderReturn(req.user.id, req.params.orderNumber, req.body);
  res.status(200).json(new ApiResponse(200, result.message, result));
});

export const getOrderInvoice = asyncHandler(async (req, res) => {
  const invoice = await getOrderInvoicePayload(req.user.id, req.params.orderNumber);
  res.status(200).json(new ApiResponse(200, 'Invoice retrieved', { invoice }));
});

export const postBuyAgainOrder = asyncHandler(async (req, res) => {
  const result = await buyAgainFromOrder(req.user.id, req.params.orderNumber);
  res.status(200).json(new ApiResponse(200, result.message, result));
});
