import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getRazorpayClient, isRazorpayConfigured } from '../config/razorpay.js';
import { Address } from '../models/Address.model.js';
import { Order } from '../models/Order.model.js';
import { Payment } from '../models/Payment.model.js';
import { Product } from '../models/Product.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import {
  createCustomerAddress,
  listCustomerAddresses,
} from './account.service.js';
import {
  getUserCart,
  mergeGuestCartWithUserCart,
  saveUserCartItems,
  validateCartItems,
} from './cart.service.js';
import { devStore, newDevId } from './devMemoryStore.js';
import { isMailerConfigured, sendOrderConfirmationEmail } from './email.service.js';
import { adminMemoryStore } from '../admin/services/adminMemoryStore.js';
import {
  allocateFefoBatchesForItem,
  restoreFefoBatchesForItem,
} from '../admin/services/adminBatch.service.js';
import { recordStockMovement } from '../admin/services/adminCatalog.service.js';
import {
  getStoreSettingsData,
  validateCouponForSubtotal,
} from '../admin/services/adminOperations.service.js';

const isDbReady = () => mongoose.connection.readyState === 1;

const ensureDbOrDev = () => {
  if (!isDbReady() && env.NODE_ENV === 'production') {
    throw new ApiError(503, 'Database unavailable.');
  }
};

const ensureRazorpayTestModeOnly = () => {
  if (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_ID.startsWith('rzp_live_')) {
    throw new ApiError(
      403,
      'Live Razorpay keys are blocked in this environment. Only rzp_test_ keys are permitted.'
    );
  }
};

const generateOrderNumber = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `AN-${datePart}-${randPart}`;
};

const decrementCatalogStock = async (items = [], session = null, orderNumber = '') => {
  const nowMs = Date.now();
  const nonBatchItems = [];

  for (const item of items) {
    const fefoRes = await allocateFefoBatchesForItem({
      productSlug: item.productSlug,
      sku: item.sku,
      quantity: item.quantity,
      orderNumber,
      session,
    });
    if (fefoRes.usedFefo) {
      item.batchAllocations = fefoRes.allocations;
    } else {
      nonBatchItems.push(item);
    }
  }

  if (nonBatchItems.length === 0) {
    return;
  }

  if (!isDbReady()) {
    // Synchronous pre-check prevents concurrent event-loop overselling
    const deltas = [];
    for (const item of nonBatchItems) {
      const skuUpper = String(item.sku).toUpperCase();
      const qty = Number(item.quantity || 0);
      const prod = adminMemoryStore.products.get(String(item.productSlug).toLowerCase());
      const variant = prod?.variants?.find((v) => String(v.sku).toUpperCase() === skuUpper);
      if (variant?.expiryDate && new Date(variant.expiryDate).getTime() <= nowMs) {
        throw new ApiError(
          409,
          `${item.productName} (${item.flavour}) batch has expired and cannot be allocated.`
        );
      }
      const baseStock = Number(variant?.stock ?? 0);
      const key = `${item.productSlug}::${skuUpper}`;
      const priorSold = devStore.stockSold.get(key) || 0;
      const available = Math.max(0, baseStock - priorSold);
      if (available < qty) {
        throw new ApiError(
          409,
          `Insufficient remaining stock for ${item.productName} (${item.flavour}) while finalizing payment.`
        );
      }
      deltas.push({ item, key, skuUpper, qty, priorSold, available });
    }

    for (const d of deltas) {
      devStore.stockSold.set(d.key, d.priorSold + d.qty);
    }

    for (const d of deltas) {
      await recordStockMovement({
        productSlug: d.item.productSlug,
        productName: d.item.productName,
        brandName: d.item.brandName || '',
        sku: d.skuUpper,
        adjustmentType: 'order_deduction',
        previousQuantity: d.available,
        changedQuantity: -d.qty,
        newQuantity: d.available - d.qty,
        reason: `Order confirmed (${orderNumber || 'checkout'})`,
        notes: 'Automated checkout stock deduction',
        referenceId: orderNumber,
        actor: { name: 'Checkout / Payment Gateway', role: 'gateway' },
      });
    }
    return;
  }

  for (const item of nonBatchItems) {
    const skuUpper = String(item.sku).toUpperCase();
    const qty = Number(item.quantity || 0);
    const updated = await Product.findOneAndUpdate(
      {
        _id: item.product,
        variants: {
          $elemMatch: {
            sku: skuUpper,
            stock: { $gte: qty },
            $or: [{ expiryDate: null }, { expiryDate: { $gt: new Date(nowMs) } }],
          },
        },
      },
      {
        $inc: { 'variants.$.stock': -qty },
      },
      { new: true, session }
    );

    if (!updated) {
      throw new ApiError(
        409,
        `Insufficient non-expired stock for ${item.productName} (${item.flavour}) while finalizing payment.`
      );
    }

    const updatedVar = (updated.variants || []).find(
      (v) => String(v.sku).toUpperCase() === skuUpper
    );
    const newQty = Number(updatedVar?.stock ?? 0);
    await recordStockMovement({
      productSlug: item.productSlug,
      productName: item.productName,
      brandName: item.brandName || '',
      sku: skuUpper,
      adjustmentType: 'order_deduction',
      previousQuantity: newQty + qty,
      changedQuantity: -qty,
      newQuantity: newQty,
      reason: `Order confirmed (${orderNumber || 'checkout'})`,
      notes: 'Automated checkout stock deduction',
      referenceId: orderNumber,
      actor: { name: 'Checkout / Payment Gateway', role: 'gateway' },
    });
  }
};

const resolveCustomerAddress = async (userId, { addressId, address, saveAddress }) => {
  if (addressId) {
    if (!isDbReady()) {
      const existing = (devStore.addresses.get(String(userId)) || []).find(
        (a) => String(a._id) === String(addressId)
      );
      if (!existing) {
        throw new ApiError(404, 'Selected delivery address was not found in your account.');
      }
      return {
        label: existing.label || 'Home',
        fullName: existing.fullName,
        phone: existing.phone,
        street: existing.street,
        landmark: existing.landmark || '',
        city: existing.city,
        state: existing.state,
        pincode: existing.pincode,
        country: existing.country || 'India',
      };
    }

    const found = await Address.findOne({ _id: addressId, user: userId }).lean();
    if (!found) {
      throw new ApiError(404, 'Selected delivery address was not found in your account.');
    }
    return {
      label: found.label || 'Home',
      fullName: found.fullName,
      phone: found.phone,
      street: found.street,
      landmark: found.landmark || '',
      city: found.city,
      state: found.state,
      pincode: found.pincode,
      country: found.country || 'India',
    };
  }

  if (saveAddress && address) {
    await createCustomerAddress(userId, { ...address, isDefault: false });
  }

  return {
    label: address.label || 'Home',
    fullName: address.fullName,
    phone: address.phone,
    street: address.street,
    landmark: address.landmark || '',
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    country: 'India',
  };
};

export const getCheckoutSummary = async (userId) => {
  ensureDbOrDev();
  ensureRazorpayTestModeOnly();

  const [cart, addresses, settings] = await Promise.all([
    getUserCart(userId),
    listCustomerAddresses(userId),
    getStoreSettingsData(),
  ]);

  const gatewayConfigured = isRazorpayConfigured();
  const subtotal = Number(cart?.summary?.subtotalInr || 0);
  const threshold = Number(settings?.freeShippingThresholdInr || 0);
  const baseShipping = Number(settings?.shippingChargeInr || 0);
  const shippingConfigured = Boolean(settings?.shippingConfigured);
  const computedShipping =
    shippingConfigured && subtotal > 0 && (threshold === 0 || subtotal < threshold)
      ? baseShipping
      : 0;

  return {
    cart,
    addresses,
    storePricingConfig: {
      shippingChargeInr: baseShipping,
      freeShippingThresholdInr: threshold,
      shippingConfigured,
      gstRatePercent: Number(settings?.gstRatePercent ?? 18),
      gstIncludedInPrice: settings?.gstIncludedInPrice !== false,
    },
    deliveryOptions: [
      {
        id: 'standard-india',
        label: 'Standard Pan-India Dispatch',
        chargeInr: shippingConfigured ? computedShipping : null,
        configured: shippingConfigured,
        note: shippingConfigured
          ? threshold > 0
            ? `Free shipping above INR ${threshold}; INR ${baseShipping} otherwise.`
            : `Flat shipping INR ${baseShipping}.`
          : 'Shipping fee rules and courier estimates are not yet configured.',
      },
    ],
    paymentGateway: {
      provider: 'razorpay',
      mode: 'test',
      configured: gatewayConfigured,
      keyId: gatewayConfigured ? env.RAZORPAY_KEY_ID : null,
    },
  };
};

export const createCheckoutOrder = async (userId, payload) => {
  ensureDbOrDev();
  ensureRazorpayTestModeOnly();

  // Idempotency guard: prevent duplicate orders on double clicks / network retries
  if (payload.idempotencyKey) {
    let existingOrder = null;
    if (!isDbReady()) {
      const existingOrderNo = devStore.idempotencyOrders.get(
        `${String(userId)}::${payload.idempotencyKey}`
      );
      existingOrder = existingOrderNo ? devStore.orders.get(existingOrderNo) : null;
    } else {
      existingOrder = await Order.findOne({
        user: userId,
        idempotencyKey: payload.idempotencyKey,
      }).lean();
    }

    if (existingOrder) {
      const gatewayConfigured = isRazorpayConfigured();
      return {
        idempotentReplay: true,
        order: existingOrder,
        gatewayConfigured,
        razorpayOrder: existingOrder.razorpayOrderId
          ? {
              id: existingOrder.razorpayOrderId,
              amount: Math.round(existingOrder.pricing.totalAmountInr * 100),
              currency: 'INR',
              keyId: gatewayConfigured ? env.RAZORPAY_KEY_ID : null,
              mode: 'test',
            }
          : null,
      };
    }
  }

  // Always compute authoritative cart totals from backend catalog
  const cartResult =
    Array.isArray(payload.items) && payload.items.length > 0
      ? await validateCartItems(payload.items)
      : await getUserCart(userId);

  if (!cartResult?.items?.length || cartResult.summary.totalUnits === 0) {
    throw new ApiError(400, 'Cannot create an order with an empty cart.');
  }

  if (!cartResult.summary.canCheckout || (cartResult.issues || []).length > 0) {
    throw new ApiError(
      409,
      cartResult.issues?.[0]?.message ||
        'One or more items in your cart are out of stock or unavailable.'
    );
  }

  const deliveryAddress = await resolveCustomerAddress(userId, payload);

  const orderItems = cartResult.items
    .filter((item) => item.validQuantity > 0)
    .map((item) => ({
      product: item.productId,
      productSlug: item.productSlug,
      productName: item.productName,
      brandName: item.brandName || '',
      sku: item.sku,
      flavour: item.flavour,
      sizeLabel: item.sizeLabel,
      imageUrl: item.image?.url || '',
      unitPriceInr: item.priceInr,
      unitMrpInr: item.mrpInr,
      quantity: item.validQuantity,
      lineSubtotalInr: item.lineSubtotalInr,
    }));

  const settings = await getStoreSettingsData();
  const subtotalInr = cartResult.summary.subtotalInr;

  let couponCode = '';
  let couponDiscountInr = 0;
  if (payload.couponCode && payload.couponCode.trim()) {
    const couponInfo = await validateCouponForSubtotal({
      code: payload.couponCode,
      subtotalInr,
    });
    couponCode = couponInfo.code;
    couponDiscountInr = couponInfo.discountInr;
  }

  const discountedSubtotal = Math.max(0, subtotalInr - couponDiscountInr);
  const shippingConfigured = Boolean(settings?.shippingConfigured);
  const freeThreshold = Number(settings?.freeShippingThresholdInr || 0);
  const shippingChargeInr =
    shippingConfigured &&
    discountedSubtotal > 0 &&
    (freeThreshold === 0 || discountedSubtotal < freeThreshold)
      ? Number(settings?.shippingChargeInr || 0)
      : 0;

  const gstRate = Number(settings?.gstRatePercent ?? 0);
  const gstIncludedInPrice = settings?.gstIncludedInPrice !== false;
  const taxConfigured = gstRate > 0;
  const taxAmountInr =
    taxConfigured && !gstIncludedInPrice
      ? Math.round((discountedSubtotal * gstRate) / 100)
      : 0;

  const pricing = {
    subtotalInr,
    mrpTotalInr: cartResult.summary.mrpTotalInr,
    discountTotalInr: cartResult.summary.totalSavingsInr + couponDiscountInr,
    couponCode,
    couponDiscountInr,
    shippingChargeInr,
    shippingConfigured,
    taxAmountInr,
    taxConfigured,
    totalAmountInr: discountedSubtotal + shippingChargeInr + taxAmountInr,
    currency: 'INR',
  };

  const orderNumber = generateOrderNumber();
  const gatewayConfigured = isRazorpayConfigured();
  let razorpayOrder = null;

  if (gatewayConfigured) {
    const client = getRazorpayClient();
    const amountPaise = Math.round(pricing.totalAmountInr * 100);
    if (amountPaise < 100) {
      throw new ApiError(400, 'Order total must be at least ₹1.00 for gateway processing.');
    }

    try {
      const createdRzp = await client.orders.create({
        amount: amountPaise,
        currency: 'INR',
        receipt: orderNumber,
        notes: {
          orderNumber,
          userId: String(userId),
          mode: 'test',
        },
      });
      razorpayOrder = {
        id: createdRzp.id,
        amount: createdRzp.amount,
        currency: createdRzp.currency || 'INR',
        keyId: env.RAZORPAY_KEY_ID,
        mode: 'test',
      };
    } catch (err) {
      logger.error(`Razorpay order creation failed for ${orderNumber}: ${err.message}`);
      throw new ApiError(502, 'Unable to initialize Razorpay test payment session.');
    }
  }

  let savedOrder;

  if (!isDbReady()) {
    const orderId = newDevId();
    const initialHistory = [
      {
        status: 'pending_payment',
        timestamp: new Date(),
        note: gatewayConfigured
          ? 'Order created and Razorpay test-mode session initialized.'
          : 'Order created as pending payment (Razorpay test credentials unconfigured).',
        actor: 'system',
      },
    ];
    savedOrder = {
      _id: orderId,
      orderNumber,
      user: String(userId),
      idempotencyKey: payload.idempotencyKey,
      deliveryAddress,
      items: orderItems,
      pricing,
      paymentMethod: 'razorpay',
      gatewayMode: 'test',
      gatewayConfigured,
      paymentStatus: 'pending',
      orderStatus: 'pending_payment',
      razorpayOrderId: razorpayOrder?.id || undefined,
      failureReason: '',
      statusHistory: initialHistory,
      returnInfo: { status: 'none' },
      createdAt: new Date(),
    };
    devStore.orders.set(orderNumber, savedOrder);
    if (payload.idempotencyKey) {
      devStore.idempotencyOrders.set(
        `${String(userId)}::${payload.idempotencyKey}`,
        orderNumber
      );
    }
    if (razorpayOrder?.id) {
      devStore.razorpayOrders.set(razorpayOrder.id, orderNumber);
      devStore.payments.set(razorpayOrder.id, {
        _id: newDevId(),
        order: orderId,
        orderNumber,
        user: String(userId),
        gateway: 'razorpay',
        mode: 'test',
        amountInr: pricing.totalAmountInr,
        amountPaise: razorpayOrder.amount,
        currency: 'INR',
        razorpayOrderId: razorpayOrder.id,
        signatureVerified: false,
        status: 'created',
        createdAt: new Date(),
      });
    }
  } else {
    savedOrder = await Order.create({
      orderNumber,
      user: userId,
      idempotencyKey: payload.idempotencyKey,
      deliveryAddress,
      items: orderItems,
      pricing,
      paymentMethod: 'razorpay',
      gatewayMode: 'test',
      gatewayConfigured,
      paymentStatus: 'pending',
      orderStatus: 'pending_payment',
      razorpayOrderId: razorpayOrder?.id || undefined,
      statusHistory: [
        {
          status: 'pending_payment',
          timestamp: new Date(),
          note: gatewayConfigured
            ? 'Order created and Razorpay test-mode session initialized.'
            : 'Order created as pending payment (Razorpay test credentials unconfigured).',
          actor: 'system',
        },
      ],
    });

    if (razorpayOrder?.id) {
      await Payment.create({
        order: savedOrder._id,
        orderNumber,
        user: userId,
        gateway: 'razorpay',
        mode: 'test',
        amountInr: pricing.totalAmountInr,
        amountPaise: razorpayOrder.amount,
        currency: 'INR',
        razorpayOrderId: razorpayOrder.id,
        signatureVerified: false,
        status: 'created',
      });
    }
    savedOrder = savedOrder.toObject();
  }

  return {
    idempotentReplay: false,
    order: savedOrder,
    gatewayConfigured,
    razorpayOrder,
    message: gatewayConfigured
      ? 'Order initialized for Razorpay test-mode payment.'
      : 'Order recorded in pending-payment state. Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env to enable test-mode payment capture.',
  };
};

const verifyHmacSignature = (payloadText, providedSignature, secret) => {
  if (!payloadText || !providedSignature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(payloadText).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(String(providedSignature).trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
};

const finalizeConfirmedPayment = async ({
  orderRecord,
  razorpayPaymentId,
  webhookEventId = null,
}) => {
  const userId = String(orderRecord.user);

  // Idempotent return if this order is already verified & paid
  if (orderRecord.paymentStatus === 'paid') {
    return {
      order: orderRecord,
      alreadyConfirmed: true,
      confirmationEmailSent: false,
      emailServiceConfigured: isMailerConfigured(),
    };
  }

  const paidAt = new Date();

  if (!isDbReady()) {
    if (orderRecord.paymentStatus === 'paid') {
      return {
        order: orderRecord,
        alreadyConfirmed: true,
        confirmationEmailSent: false,
        emailServiceConfigured: isMailerConfigured(),
      };
    }

    await decrementCatalogStock(orderRecord.items, null, orderRecord.orderNumber);

    orderRecord.paymentStatus = 'paid';
    orderRecord.orderStatus = 'confirmed';
    orderRecord.razorpayPaymentId = razorpayPaymentId;
    orderRecord.paidAt = paidAt;
    orderRecord.failureReason = '';
    orderRecord.statusHistory = [
      ...(orderRecord.statusHistory || []),
      {
        status: 'confirmed',
        timestamp: paidAt,
        note: 'Payment verified via Razorpay HMAC signature.',
        actor: 'gateway',
      },
    ];

    const payRec = orderRecord.razorpayOrderId
      ? devStore.payments.get(orderRecord.razorpayOrderId)
      : null;
    if (payRec) {
      payRec.status = 'captured';
      payRec.razorpayPaymentId = razorpayPaymentId;
      payRec.signatureVerified = true;
      payRec.verifiedAt = paidAt;
      if (webhookEventId) payRec.webhookEventId = webhookEventId;
    }

    await saveUserCartItems(userId, []);
    const customer = devStore.users.get(userId);
    const emailRes = customer
      ? await sendOrderConfirmationEmail({
          email: customer.email,
          name: customer.name,
          order: orderRecord,
        })
      : { sent: false };

    return {
      order: orderRecord,
      alreadyConfirmed: false,
      confirmationEmailSent: Boolean(emailRes.sent),
      emailServiceConfigured: isMailerConfigured(),
    };
  }

  const persistPaidInMongo = async (sessionObj = null) => {
    // Atomic claim prevents duplicate stock deduction from concurrent verify + webhook requests
    const claimed = await Order.findOneAndUpdate(
      { _id: orderRecord._id, paymentStatus: { $ne: 'paid' } },
      {
        $set: {
          paymentStatus: 'paid',
          orderStatus: 'confirmed',
          razorpayPaymentId,
          paidAt,
          failureReason: '',
        },
        $push: {
          statusHistory: {
            status: 'confirmed',
            timestamp: paidAt,
            note: 'Payment verified via Razorpay HMAC signature.',
            actor: 'gateway',
          },
        },
      },
      { new: true, ...(sessionObj ? { session: sessionObj } : {}) }
    ).lean();

    if (!claimed) {
      const latest = await Order.findById(orderRecord._id).lean();
      return { alreadyConfirmed: true, order: latest || orderRecord };
    }

    try {
      await decrementCatalogStock(orderRecord.items, sessionObj, orderRecord.orderNumber);
    } catch (stockErr) {
      if (!sessionObj) {
        await Order.updateOne(
          { _id: orderRecord._id },
          {
            $set: {
              paymentStatus: 'failed',
              orderStatus: 'pending_payment',
              failureReason: stockErr.message,
            },
          }
        );
      }
      throw stockErr;
    }

    const savedOrder = await Order.findByIdAndUpdate(
      orderRecord._id,
      { $set: { items: orderRecord.items } },
      { new: true, ...(sessionObj ? { session: sessionObj } : {}) }
    ).lean();

    await Payment.updateOne(
      { razorpayOrderId: orderRecord.razorpayOrderId },
      {
        $set: {
          status: 'captured',
          razorpayPaymentId,
          signatureVerified: true,
          verifiedAt: paidAt,
          ...(webhookEventId ? { webhookEventId } : {}),
        },
      },
      sessionObj ? { session: sessionObj } : undefined
    );

    return { alreadyConfirmed: false, order: savedOrder || claimed };
  };

  // MongoDB path with transaction fallback for standalone servers
  let persistResult;
  const session = await mongoose.startSession();
  try {
    try {
      await session.withTransaction(async () => {
        persistResult = await persistPaidInMongo(session);
      });
    } catch (txErr) {
      const msg = String(txErr?.message || '');
      if (msg.includes('replica set') || msg.includes('Transaction numbers')) {
        persistResult = await persistPaidInMongo(null);
      } else {
        throw txErr;
      }
    }
  } finally {
    await session.endSession();
  }

  if (persistResult?.alreadyConfirmed) {
    return {
      order: persistResult.order,
      alreadyConfirmed: true,
      confirmationEmailSent: false,
      emailServiceConfigured: isMailerConfigured(),
    };
  }

  const updatedOrder = persistResult?.order;

  await saveUserCartItems(userId, []);

  const customer = await User.findById(userId).select('email name').lean();
  const emailRes = customer
    ? await sendOrderConfirmationEmail({
        email: customer.email,
        name: customer.name,
        order: updatedOrder || orderRecord,
      })
    : { sent: false };

  return {
    order: updatedOrder || orderRecord,
    alreadyConfirmed: false,
    confirmationEmailSent: Boolean(emailRes.sent),
    emailServiceConfigured: isMailerConfigured(),
  };
};

export const verifyRazorpayPayment = async (
  userId,
  { orderNumber, razorpay_order_id, razorpay_payment_id, razorpay_signature }
) => {
  ensureDbOrDev();
  ensureRazorpayTestModeOnly();

  if (!isRazorpayConfigured()) {
    throw new ApiError(
      503,
      'Razorpay test-mode keys are not configured on the server; payment verification cannot run.'
    );
  }

  let orderRecord = null;
  if (!isDbReady()) {
    const candidate = devStore.orders.get(orderNumber);
    if (candidate && String(candidate.user) === String(userId)) {
      orderRecord = candidate;
    }
  } else {
    orderRecord = await Order.findOne({ orderNumber, user: userId }).lean();
  }

  if (!orderRecord) {
    throw new ApiError(404, `Order '${orderNumber}' not found for your account.`);
  }

  if (!orderRecord.razorpayOrderId || orderRecord.razorpayOrderId !== razorpay_order_id) {
    throw new ApiError(400, 'Gateway order ID mismatch.');
  }

  if (orderRecord.paymentStatus === 'paid' && orderRecord.razorpayPaymentId === razorpay_payment_id) {
    return {
      order: orderRecord,
      alreadyConfirmed: true,
      confirmationEmailSent: false,
      emailServiceConfigured: isMailerConfigured(),
    };
  }

  const signatureValid = verifyHmacSignature(
    `${orderRecord.razorpayOrderId}|${razorpay_payment_id}`,
    razorpay_signature,
    env.RAZORPAY_KEY_SECRET
  );

  if (!signatureValid) {
    logger.warn(`Invalid Razorpay signature reported for order ${orderNumber}`);
    if (!isDbReady()) {
      orderRecord.paymentStatus = 'failed';
      orderRecord.failureReason = 'Invalid payment signature.';
      const payRec = devStore.payments.get(orderRecord.razorpayOrderId);
      if (payRec) {
        payRec.status = 'failed';
        payRec.failureDescription = 'Invalid payment signature.';
      }
    } else {
      await Promise.all([
        Order.updateOne(
          { _id: orderRecord._id, paymentStatus: { $ne: 'paid' } },
          { $set: { paymentStatus: 'failed', failureReason: 'Invalid payment signature.' } }
        ),
        Payment.updateOne(
          { razorpayOrderId: orderRecord.razorpayOrderId },
          { $set: { status: 'failed', failureDescription: 'Invalid payment signature.' } }
        ),
      ]);
    }
    throw new ApiError(400, 'Payment signature verification failed. Order has not been marked paid.');
  }

  return finalizeConfirmedPayment({
    orderRecord,
    razorpayPaymentId: razorpay_payment_id,
  });
};

export const recordRazorpayFailure = async (userId, { orderNumber, reason }) => {
  ensureDbOrDev();

  if (!isDbReady()) {
    const order = devStore.orders.get(orderNumber);
    if (!order || String(order.user) !== String(userId)) {
      throw new ApiError(404, `Order '${orderNumber}' not found.`);
    }
    if (order.paymentStatus !== 'paid') {
      order.paymentStatus = 'failed';
      order.failureReason = reason;
      const payRec = order.razorpayOrderId ? devStore.payments.get(order.razorpayOrderId) : null;
      if (payRec) {
        payRec.status = 'failed';
        payRec.failureDescription = reason;
      }
    }
    return { order };
  }

  const order = await Order.findOneAndUpdate(
    { orderNumber, user: userId, paymentStatus: { $ne: 'paid' } },
    { $set: { paymentStatus: 'failed', failureReason: reason } },
    { new: true }
  ).lean();

  if (!order) {
    const existing = await Order.findOne({ orderNumber, user: userId }).lean();
    if (!existing) throw new ApiError(404, `Order '${orderNumber}' not found.`);
    return { order: existing };
  }

  if (order.razorpayOrderId) {
    await Payment.updateOne(
      { razorpayOrderId: order.razorpayOrderId },
      { $set: { status: 'failed', failureDescription: reason } }
    );
  }

  return { order };
};

export const processRazorpayWebhook = async ({ rawBody, signature, eventId, body }) => {
  ensureDbOrDev();

  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    throw new ApiError(503, 'RAZORPAY_WEBHOOK_SECRET is not configured.');
  }

  const payloadToVerify = rawBody || JSON.stringify(body || {});
  const valid = verifyHmacSignature(payloadToVerify, signature, env.RAZORPAY_WEBHOOK_SECRET);
  if (!valid) {
    logger.warn('Rejected Razorpay webhook due to invalid signature.');
    throw new ApiError(400, 'Invalid Razorpay webhook signature.');
  }

  const dedupeKey =
    eventId ||
    `${body?.event || 'unknown'}:${body?.payload?.payment?.entity?.id || crypto.createHash('sha256').update(payloadToVerify).digest('hex')}`;

  if (!isDbReady()) {
    if (devStore.webhookEvents.has(dedupeKey)) {
      return { processed: true, duplicate: true };
    }
    devStore.webhookEvents.add(dedupeKey);
  } else {
    const already = await Payment.findOne({ webhookEventId: dedupeKey }).select('_id').lean();
    if (already) {
      return { processed: true, duplicate: true };
    }
  }

  const eventName = body?.event;
  const paymentEntity = body?.payload?.payment?.entity;
  const rzpOrderId = paymentEntity?.order_id || body?.payload?.order?.entity?.id;
  const rzpPaymentId = paymentEntity?.id;

  if (!rzpOrderId) {
    return { processed: true, duplicate: false, ignored: true };
  }

  let orderRecord = null;
  if (!isDbReady()) {
    const orderNumber = devStore.razorpayOrders.get(rzpOrderId);
    orderRecord = orderNumber ? devStore.orders.get(orderNumber) : null;
  } else {
    orderRecord = await Order.findOne({ razorpayOrderId: rzpOrderId }).lean();
  }

  if (!orderRecord) {
    return { processed: true, duplicate: false, ignored: true };
  }

  if ((eventName === 'payment.captured' || eventName === 'order.paid') && rzpPaymentId) {
    await finalizeConfirmedPayment({
      orderRecord,
      razorpayPaymentId: rzpPaymentId,
      webhookEventId: dedupeKey,
    });
    return { processed: true, duplicate: false, event: eventName };
  }

  if (eventName === 'payment.failed') {
    const failReason = paymentEntity?.error_description || 'Gateway reported payment failure.';
    await recordRazorpayFailure(String(orderRecord.user), {
      orderNumber: orderRecord.orderNumber,
      reason: failReason,
    });
    return { processed: true, duplicate: false, event: eventName };
  }

  return { processed: true, duplicate: false, event: eventName };
};

const CANCELLABLE_STATUSES = new Set(['pending_payment', 'confirmed', 'processing']);
const RETURN_WINDOW_DAYS = 7;

const incrementCatalogStock = async (items = [], orderNumber = '') => {
  const unbatched = [];
  for (const item of items) {
    if (Array.isArray(item.batchAllocations) && item.batchAllocations.length > 0) {
      await restoreFefoBatchesForItem({
        productSlug: item.productSlug,
        sku: item.sku,
        batchAllocations: item.batchAllocations,
        orderNumber,
        movementType: 'order_cancellation_restore',
        actor: { name: 'Customer Cancellation', role: 'customer' },
        reason: `Customer order cancelled (${orderNumber})`,
      });
    } else {
      unbatched.push(item);
    }
  }
  if (unbatched.length === 0) return;

  if (!isDbReady()) {
    for (const item of unbatched) {
      const skuUpper = String(item.sku).toUpperCase();
      const qty = Number(item.quantity || 0);
      const prod = adminMemoryStore.products.get(String(item.productSlug).toLowerCase());
      const variant = prod?.variants?.find((v) => String(v.sku).toUpperCase() === skuUpper);
      const baseStock = Number(variant?.stock ?? 0);
      const key = `${item.productSlug}::${skuUpper}`;
      const priorSold = devStore.stockSold.get(key) || 0;
      const prevAvail = Math.max(0, baseStock - priorSold);
      const nextSold = Math.max(0, priorSold - qty);
      devStore.stockSold.set(key, nextSold);
      const newAvail = Math.max(0, baseStock - nextSold);
      await recordStockMovement({
        productSlug: item.productSlug,
        productName: item.productName,
        brandName: item.brandName || '',
        sku: skuUpper,
        adjustmentType: 'order_cancellation_restore',
        previousQuantity: prevAvail,
        changedQuantity: newAvail - prevAvail,
        newQuantity: newAvail,
        reason: `Customer order cancelled (${orderNumber})`,
        notes: 'Automated stock restoration on eligible cancellation',
        referenceId: orderNumber,
        actor: { name: 'Customer Cancellation', role: 'customer' },
      });
    }
    return;
  }

  for (const item of unbatched) {
    const skuUpper = String(item.sku).toUpperCase();
    const qty = Number(item.quantity || 0);
    const updated = await Product.findOneAndUpdate(
      { _id: item.product, 'variants.sku': skuUpper },
      { $inc: { 'variants.$.stock': qty } },
      { new: true }
    ).lean();
    const updatedVar = (updated?.variants || []).find(
      (v) => String(v.sku).toUpperCase() === skuUpper
    );
    const newQty = Number(updatedVar?.stock ?? qty);
    await recordStockMovement({
      productSlug: item.productSlug,
      productName: item.productName,
      brandName: item.brandName || '',
      sku: skuUpper,
      adjustmentType: 'order_cancellation_restore',
      previousQuantity: Math.max(0, newQty - qty),
      changedQuantity: qty,
      newQuantity: newQty,
      reason: `Customer order cancelled (${orderNumber})`,
      notes: 'Automated stock restoration on eligible cancellation',
      referenceId: orderNumber,
      actor: { name: 'Customer Cancellation', role: 'customer' },
    });
  }
};

export const computeOrderEligibility = (order) => {
  const status = order?.orderStatus || 'pending_payment';
  const canCancel = CANCELLABLE_STATUSES.has(status);
  let cancelIneligibleReason = '';
  if (!canCancel) {
    cancelIneligibleReason =
      status === 'cancelled'
        ? 'Order has already been cancelled.'
        : 'Orders cannot be cancelled after shipping dispatch.';
  }

  const returnStatus = order?.returnInfo?.status || 'none';
  let canRequestReturn = false;
  let returnIneligibleReason = '';

  if (status !== 'delivered') {
    returnIneligibleReason =
      status === 'return_requested' || status === 'returned'
        ? 'A return has already been recorded for this order.'
        : 'Returns can only be requested after the order is delivered.';
  } else if (returnStatus !== 'none') {
    returnIneligibleReason = 'A return request has already been submitted for this order.';
  } else if (order.deliveredAt) {
    const daysSinceDelivery =
      (Date.now() - new Date(order.deliveredAt).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceDelivery > RETURN_WINDOW_DAYS) {
      returnIneligibleReason = `Return window (${RETURN_WINDOW_DAYS} days from delivery) has expired.`;
    } else {
      canRequestReturn = true;
    }
  } else {
    canRequestReturn = true;
  }

  return {
    canCancel,
    cancelIneligibleReason,
    canRequestReturn,
    returnIneligibleReason,
    canBuyAgain: Array.isArray(order?.items) && order.items.length > 0,
  };
};

export const listCustomerOrders = async (
  userId,
  { search = '', status = 'all', sort = 'newest', page = 1, limit = 8 } = {}
) => {
  ensureDbOrDev();
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(30, Math.max(1, Number(limit) || 8));
  const searchLower = String(search || '').trim().toLowerCase();

  let allOrders;
  if (!isDbReady()) {
    allOrders = Array.from(devStore.orders.values()).filter(
      (o) => String(o.user) === String(userId)
    );
  } else {
    allOrders = await Order.find({ user: userId }).lean();
  }

  let filtered = allOrders;
  if (status && status !== 'all') {
    filtered = filtered.filter((o) => o.orderStatus === status);
  }
  if (searchLower) {
    filtered = filtered.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(searchLower) ||
        (o.items || []).some((i) => i.productName.toLowerCase().includes(searchLower))
    );
  }

  filtered.sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();
    return sort === 'oldest' ? timeA - timeB : timeB - timeA;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const clampedPage = Math.min(safePage, totalPages);
  const start = (clampedPage - 1) * safeLimit;
  const pagedOrders = filtered.slice(start, start + safeLimit);

  return {
    orders: pagedOrders,
    pagination: {
      page: clampedPage,
      limit: safeLimit,
      total,
      totalPages,
    },
  };
};

export const getCustomerOrderByNumber = async (userId, orderNumber) => {
  ensureDbOrDev();
  let order = null;
  if (!isDbReady()) {
    const candidate = devStore.orders.get(orderNumber);
    if (candidate && String(candidate.user) === String(userId)) {
      order = candidate;
    }
  } else {
    order = await Order.findOne({ orderNumber, user: userId }).lean();
  }
  if (!order) {
    throw new ApiError(404, `Order '${orderNumber}' not found.`);
  }
  return order;
};

export const getCustomerOrderDetailWithEligibility = async (userId, orderNumber) => {
  const order = await getCustomerOrderByNumber(userId, orderNumber);
  return {
    order,
    eligibility: computeOrderEligibility(order),
  };
};

export const cancelCustomerOrder = async (userId, orderNumber, { reason }) => {
  ensureDbOrDev();
  const order = await getCustomerOrderByNumber(userId, orderNumber);
  const eligibility = computeOrderEligibility(order);

  if (!eligibility.canCancel) {
    throw new ApiError(409, eligibility.cancelIneligibleReason || 'Order cannot be cancelled.');
  }

  const now = new Date();
  const refundStatus =
    order.paymentStatus === 'paid' ? 'pending_gateway_review' : 'not_applicable';

  if (order.paymentStatus === 'paid') {
    await incrementCatalogStock(order.items, order.orderNumber);
  }

  const note =
    order.paymentStatus === 'paid'
      ? `Cancelled by customer (${reason}). Refund review required via Razorpay.`
      : `Cancelled by customer (${reason}).`;

  if (!isDbReady()) {
    order.orderStatus = 'cancelled';
    order.cancellationInfo = { cancelledAt: now, reason, refundStatus };
    order.statusHistory = [
      ...(order.statusHistory || []),
      { status: 'cancelled', timestamp: now, note, actor: 'customer' },
    ];
    return {
      order,
      eligibility: computeOrderEligibility(order),
      message: note,
    };
  }

  const updated = await Order.findOneAndUpdate(
    { _id: order._id, user: userId },
    {
      $set: {
        orderStatus: 'cancelled',
        cancellationInfo: { cancelledAt: now, reason, refundStatus },
      },
      $push: {
        statusHistory: { status: 'cancelled', timestamp: now, note, actor: 'customer' },
      },
    },
    { new: true }
  ).lean();

  return {
    order: updated,
    eligibility: computeOrderEligibility(updated),
    message: note,
  };
};

export const requestCustomerOrderReturn = async (userId, orderNumber, { reason }) => {
  ensureDbOrDev();
  const order = await getCustomerOrderByNumber(userId, orderNumber);
  const eligibility = computeOrderEligibility(order);

  if (!eligibility.canRequestReturn) {
    throw new ApiError(
      409,
      eligibility.returnIneligibleReason || 'Order is not eligible for return.'
    );
  }

  const now = new Date();
  const note = `Return requested by customer: ${reason}`;

  if (!isDbReady()) {
    order.orderStatus = 'return_requested';
    order.returnInfo = { requestedAt: now, reason, status: 'requested' };
    order.statusHistory = [
      ...(order.statusHistory || []),
      { status: 'return_requested', timestamp: now, note, actor: 'customer' },
    ];
    return {
      order,
      eligibility: computeOrderEligibility(order),
      message: 'Return request submitted cleanly for review.',
    };
  }

  const updated = await Order.findOneAndUpdate(
    { _id: order._id, user: userId },
    {
      $set: {
        orderStatus: 'return_requested',
        returnInfo: { requestedAt: now, reason, status: 'requested' },
      },
      $push: {
        statusHistory: { status: 'return_requested', timestamp: now, note, actor: 'customer' },
      },
    },
    { new: true }
  ).lean();

  return {
    order: updated,
    eligibility: computeOrderEligibility(updated),
    message: 'Return request submitted cleanly for review.',
  };
};

export const getOrderInvoicePayload = async (userId, orderNumber) => {
  const order = await getCustomerOrderByNumber(userId, orderNumber);

  let customerName = order.deliveryAddress?.fullName || '';
  let customerEmail = '';
  if (!isDbReady()) {
    const u = devStore.users.get(String(userId));
    if (u) {
      customerName = u.name || customerName;
      customerEmail = u.email || '';
    }
  } else {
    const u = await User.findById(userId).select('name email').lean();
    if (u) {
      customerName = u.name || customerName;
      customerEmail = u.email || '';
    }
  }

  return {
    invoiceNumber: `INV-${order.orderNumber}`,
    orderNumber: order.orderNumber,
    issuedAt: order.createdAt,
    seller: {
      name: 'Aurea Nutrition',
      dispatchLocation: 'Bengaluru, Karnataka, India',
    },
    customer: {
      name: customerName,
      email: customerEmail,
    },
    deliveryAddress: order.deliveryAddress,
    items: order.items,
    pricing: order.pricing,
    payment: {
      method: order.paymentMethod,
      mode: order.gatewayMode,
      status: order.paymentStatus,
      razorpayOrderId: order.razorpayOrderId || null,
      razorpayPaymentId: order.razorpayPaymentId || null,
      paidAt: order.paidAt || null,
    },
    orderStatus: order.orderStatus,
  };
};

export const buyAgainFromOrder = async (userId, orderNumber) => {
  ensureDbOrDev();
  const order = await getCustomerOrderByNumber(userId, orderNumber);

  const requestedRefs = (order.items || []).map((i) => ({
    productId: String(i.product),
    productSlug: i.productSlug,
    sku: i.sku,
    quantity: i.quantity,
  }));

  const validated = await validateCartItems(requestedRefs);
  const availableInputs = validated.items
    .filter((item) => item.validQuantity > 0)
    .map((item) => ({
      productId: String(item.productId),
      productSlug: item.productSlug,
      sku: item.sku,
      quantity: item.validQuantity,
    }));

  const unavailableItems = validated.items
    .filter((item) => item.validQuantity === 0)
    .map((item) => ({
      productSlug: item.productSlug,
      productName: item.productName || item.productSlug,
      sku: item.sku,
      reason: item.message || 'Currently out of stock or unavailable.',
    }));

  const updatedCart =
    availableInputs.length > 0
      ? await mergeGuestCartWithUserCart(userId, availableInputs)
      : await getUserCart(userId);

  return {
    cart: updatedCart,
    addedCount: availableInputs.length,
    unavailableItems,
    message:
      availableInputs.length > 0
        ? `Added ${availableInputs.length} available item(s) to your cart.`
        : 'None of the items from this order are currently available in stock.',
  };
};
