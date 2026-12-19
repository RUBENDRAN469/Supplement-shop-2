import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { getRazorpayClient, isRazorpayConfigured } from '../../config/razorpay.js';
import { Order } from '../../models/Order.model.js';
import { Payment } from '../../models/Payment.model.js';
import { Product } from '../../models/Product.model.js';
import { User } from '../../models/User.model.js';
import { devStore, newDevId } from '../../services/devMemoryStore.js';
import { ApiError } from '../../utils/ApiError.js';
import { sanitizeUser } from '../../utils/tokenUtils.js';
import { AdminActivityLog } from '../models/AdminActivityLog.model.js';
import { Coupon } from '../models/Coupon.model.js';
import { StockAlertRequest } from '../models/StockAlertRequest.model.js';
import { StoreSettings } from '../models/StoreSettings.model.js';
import { restoreFefoBatchesForItem } from './adminBatch.service.js';
import { recordStockMovement } from './adminCatalog.service.js';
import { adminMemoryStore } from './adminMemoryStore.js';

const isDbReady = () => mongoose.connection.readyState === 1;

export const getStoreSettingsData = async () => {
  if (!isDbReady()) {
    return adminMemoryStore.getSettings();
  }
  let doc = await StoreSettings.findOne({ key: 'default' }).lean();
  if (!doc) {
    doc = (await StoreSettings.create({ key: 'default' })).toObject();
  }
  return doc;
};

export const updateStoreSettingsData = async (patch) => {
  if (!isDbReady()) {
    return adminMemoryStore.updateSettings(patch);
  }
  return StoreSettings.findOneAndUpdate(
    { key: 'default' },
    { $set: patch },
    { upsert: true, new: true, runValidators: true }
  ).lean();
};

export const ORDER_TRANSITIONS = Object.freeze({
  pending_payment: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'packed', 'shipped', 'cancelled'],
  processing: ['packed', 'shipped', 'cancelled'],
  packed: ['shipped', 'out_for_delivery', 'cancelled'],
  shipped: ['out_for_delivery', 'delivered', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: ['return_requested'],
  return_requested: ['return_approved', 'return_rejected'],
  return_approved: ['returned', 'return_rejected'],
  return_rejected: ['delivered'],
  returned: [],
  cancelled: [],
});

const buildAdminActorSnapshot = (adminUser) =>
  adminUser
    ? {
        id: String(adminUser.id || adminUser._id || ''),
        name: String(adminUser.name || 'Store Staff'),
        email: String(adminUser.email || ''),
        role: String(adminUser.role || ''),
      }
    : undefined;

const restoreOrderCatalogStock = async (
  items = [],
  { orderNumber = '', movementType = 'order_cancellation_restore', actor = null, reason = '' } = {}
) => {
  const unbatched = [];
  for (const item of items) {
    if (Array.isArray(item.batchAllocations) && item.batchAllocations.length > 0) {
      await restoreFefoBatchesForItem({
        productSlug: item.productSlug,
        sku: item.sku,
        batchAllocations: item.batchAllocations,
        orderNumber,
        movementType,
        actor,
        reason,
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
        adjustmentType: movementType,
        previousQuantity: prevAvail,
        changedQuantity: newAvail - prevAvail,
        newQuantity: newAvail,
        reason: reason || `Stock restored (${orderNumber})`,
        referenceId: orderNumber,
        actor,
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
      adjustmentType: movementType,
      previousQuantity: Math.max(0, newQty - qty),
      changedQuantity: qty,
      newQuantity: newQty,
      reason: reason || `Stock restored (${orderNumber})`,
      referenceId: orderNumber,
      actor,
    });
  }
};

export const getAdminOrdersSummary = async () => {
  let orders = [];
  if (!isDbReady()) {
    orders = Array.from(devStore.orders.values());
  } else {
    const [agg] = await Order.aggregate([
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          pendingOrders: {
            $sum: { $cond: [{ $in: ['$orderStatus', ['pending_payment', 'confirmed']] }, 1, 0] },
          },
          processingOrders: {
            $sum: { $cond: [{ $in: ['$orderStatus', ['processing', 'packed']] }, 1, 0] },
          },
          shippedOrders: {
            $sum: { $cond: [{ $in: ['$orderStatus', ['shipped', 'out_for_delivery']] }, 1, 0] },
          },
          deliveredOrders: {
            $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, 1, 0] },
          },
          cancelledOrders: {
            $sum: { $cond: [{ $eq: ['$orderStatus', 'cancelled'] }, 1, 0] },
          },
          returnRequests: {
            $sum: {
              $cond: [
                {
                  $or: [
                    { $in: ['$orderStatus', ['return_requested', 'return_approved']] },
                    { $in: ['$returnInfo.status', ['requested', 'approved']] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          cancellationQueueCount: {
            $sum: {
              $cond: [
                {
                  $or: [
                    { $eq: ['$cancellationInfo.requestStatus', 'requested'] },
                    {
                      $and: [
                        { $eq: ['$orderStatus', 'cancelled'] },
                        {
                          $in: [
                            '$cancellationInfo.refundStatus',
                            ['pending_gateway_review', 'initiated'],
                          ],
                        },
                      ],
                    },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    return (
      agg || {
        totalOrders: 0,
        pendingOrders: 0,
        processingOrders: 0,
        shippedOrders: 0,
        deliveredOrders: 0,
        cancelledOrders: 0,
        returnRequests: 0,
        cancellationQueueCount: 0,
      }
    );
  }

  return {
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => ['pending_payment', 'confirmed'].includes(o.orderStatus)).length,
    processingOrders: orders.filter((o) => ['processing', 'packed'].includes(o.orderStatus)).length,
    shippedOrders: orders.filter((o) => ['shipped', 'out_for_delivery'].includes(o.orderStatus)).length,
    deliveredOrders: orders.filter((o) => o.orderStatus === 'delivered').length,
    cancelledOrders: orders.filter((o) => o.orderStatus === 'cancelled').length,
    returnRequests: orders.filter(
      (o) =>
        ['return_requested', 'return_approved'].includes(o.orderStatus) ||
        ['requested', 'approved'].includes(o.returnInfo?.status)
    ).length,
    cancellationQueueCount: orders.filter(
      (o) =>
        o.cancellationInfo?.requestStatus === 'requested' ||
        (o.orderStatus === 'cancelled' &&
          ['pending_gateway_review', 'initiated'].includes(o.cancellationInfo?.refundStatus))
    ).length,
  };
};

export const listAdminOrders = async ({
  search = '',
  status = '',
  paymentStatus = '',
  refundStatus = '',
  queue = '',
  sort = 'newest',
  from = '',
  to = '',
  page = 1,
  limit = 20,
} = {}) => {
  const q = String(search || '').trim().toLowerCase();
  const statusList = String(status || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const paymentList = String(paymentStatus || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const fromTime = from ? new Date(from).getTime() : null;
  const toTime = to ? new Date(to).getTime() + 86399999 : null;

  let allOrders = [];
  if (!isDbReady()) {
    const userById = new Map(
      Array.from(devStore.users.values()).map((u) => [String(u._id), sanitizeUser(u)])
    );
    allOrders = Array.from(devStore.orders.values()).map((o) => ({
      ...o,
      customer: userById.get(String(o.user)) || {
        name: o.deliveryAddress?.fullName || 'Customer',
        email: '',
      },
    }));
  } else {
    const raw = await Order.find({})
      .populate('user', 'name email phone isBlocked')
      .sort({ createdAt: -1 })
      .lean();
    allOrders = raw.map((o) => ({ ...o, customer: o.user || null }));
  }

  const filtered = allOrders
    .filter((o) => {
      if (statusList.length > 0 && !statusList.includes(o.orderStatus)) return false;
      if (paymentList.length > 0 && !paymentList.includes(o.paymentStatus)) return false;
      if (refundStatus && o.cancellationInfo?.refundStatus !== refundStatus) return false;
      if (queue === 'cancellations') {
        const isCancelItem =
          o.orderStatus === 'cancelled' ||
          o.cancellationInfo?.requestStatus === 'requested' ||
          ['pending_gateway_review', 'initiated', 'refunded', 'failed'].includes(
            o.cancellationInfo?.refundStatus
          );
        if (!isCancelItem) return false;
      }
      if (queue === 'returns') {
        const isReturnItem =
          ['return_requested', 'return_approved', 'return_rejected', 'returned'].includes(
            o.orderStatus
          ) || (o.returnInfo?.status && o.returnInfo.status !== 'none');
        if (!isReturnItem) return false;
      }
      const createdTime = new Date(o.createdAt).getTime();
      if (fromTime && createdTime < fromTime) return false;
      if (toTime && createdTime > toTime) return false;
      if (q) {
        const hay = [
          o.orderNumber,
          o.customer?.name,
          o.customer?.email,
          o.deliveryAddress?.fullName,
          o.deliveryAddress?.phone,
          o.trackingInfo?.trackingNumber,
          o.trackingInfo?.carrier,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sort === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sort === 'highest') {
        return Number(b.pricing?.totalAmountInr || 0) - Number(a.pricing?.totalAmountInr || 0);
      }
      if (sort === 'lowest') {
        return Number(a.pricing?.totalAmountInr || 0) - Number(b.pricing?.totalAmountInr || 0);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const total = filtered.length;
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (safePage - 1) * safeLimit;

  return {
    items: filtered.slice(start, start + safeLimit),
    meta: { page: safePage, limit: safeLimit, total, totalPages },
  };
};

export const getAdminOrderDetail = async (orderNumber) => {
  const num = String(orderNumber).trim().toUpperCase();
  if (!isDbReady()) {
    const order = devStore.orders.get(num);
    if (!order) throw new ApiError(404, `Order '${num}' not found.`);
    const user = devStore.users.get(String(order.user));
    const payment = order.razorpayOrderId ? devStore.payments.get(order.razorpayOrderId) : null;
    return {
      order: { ...order, customer: user ? sanitizeUser(user) : null },
      payment: payment || null,
      gatewayConfigured: isRazorpayConfigured(),
      gatewayMode: 'test',
      allowedTransitions: ORDER_TRANSITIONS[order.orderStatus] || [],
    };
  }

  const order = await Order.findOne({ orderNumber: num })
    .populate('user', 'name email phone isBlocked')
    .lean();
  if (!order) throw new ApiError(404, `Order '${num}' not found.`);
  const payment = await Payment.findOne({ order: order._id }).lean();
  return {
    order: { ...order, customer: order.user || null },
    payment: payment || null,
    gatewayConfigured: isRazorpayConfigured(),
    gatewayMode: 'test',
    allowedTransitions: ORDER_TRANSITIONS[order.orderStatus] || [],
  };
};

const mutateOrderRecord = async (orderNumber, mutatorFn) => {
  const num = String(orderNumber).trim().toUpperCase();

  if (!isDbReady()) {
    const order = devStore.orders.get(num);
    if (!order) throw new ApiError(404, `Order '${num}' not found.`);
    await mutatorFn(order);
    order.updatedAt = new Date();
    return getAdminOrderDetail(num);
  }

  const orderDoc = await Order.findOne({ orderNumber: num });
  if (!orderDoc) throw new ApiError(404, `Order '${num}' not found.`);
  await mutatorFn(orderDoc);
  orderDoc.updatedAt = new Date();
  await orderDoc.save();
  return getAdminOrderDetail(num);
};

export const updateAdminOrderStatus = async (orderNumber, { orderStatus, reason }, adminUser) => {
  const adminActor = buildAdminActorSnapshot(adminUser);

  return mutateOrderRecord(orderNumber, async (order) => {
    const prevStatus = order.orderStatus;
    if (orderStatus !== prevStatus) {
      const allowed = ORDER_TRANSITIONS[prevStatus] || [];
      if (!allowed.includes(orderStatus)) {
        throw new ApiError(
          409,
          `Invalid order status transition from '${prevStatus}' to '${orderStatus}'.`
        );
      }
      order.orderStatus = orderStatus;
    }

    if (orderStatus === 'delivered' && !order.deliveredAt) {
      order.deliveredAt = new Date();
    }

    if (orderStatus === 'cancelled' && prevStatus !== 'cancelled') {
      if (order.paymentStatus === 'paid') {
        await restoreOrderCatalogStock(order.items || [], {
          orderNumber,
          movementType: 'order_cancellation_restore',
          actor: adminActor,
          reason: `Admin cancelled order ${orderNumber}: ${reason}`,
        });
      }
      order.cancellationInfo = {
        ...(order.cancellationInfo || {}),
        cancelledAt: order.cancellationInfo?.cancelledAt || new Date(),
        requestStatus: 'approved',
        reason: reason || order.cancellationInfo?.reason || 'Cancelled by store admin',
        decisionNote: reason || '',
        decidedAt: new Date(),
        decidedBy: adminActor?.name || 'Admin',
        refundStatus:
          order.paymentStatus === 'paid' ? 'pending_gateway_review' : 'not_applicable',
      };
    }

    order.statusHistory = [
      ...(order.statusHistory || []),
      {
        status: order.orderStatus,
        timestamp: new Date(),
        note: reason,
        reason,
        actor: 'admin',
        adminActor,
      },
    ];
  });
};

export const updateAdminOrderShipping = async (
  orderNumber,
  { carrier, trackingNumber, trackingUrl = '', shippingNote = '', updateStatusToShipped = false },
  adminUser
) => {
  const adminActor = buildAdminActorSnapshot(adminUser);

  return mutateOrderRecord(orderNumber, async (order) => {
    if (['cancelled', 'returned', 'return_rejected'].includes(order.orderStatus)) {
      throw new ApiError(409, `Cannot update shipping details for a '${order.orderStatus}' order.`);
    }

    const now = new Date();
    if (updateStatusToShipped && order.orderStatus !== 'shipped') {
      const allowed = ORDER_TRANSITIONS[order.orderStatus] || [];
      if (!allowed.includes('shipped')) {
        throw new ApiError(
          409,
          `Cannot mark order as shipped from current status '${order.orderStatus}'.`
        );
      }
      order.orderStatus = 'shipped';
    }

    order.trackingInfo = {
      carrier,
      trackingNumber,
      trackingUrl: trackingUrl || '',
      shippingNote: shippingNote || '',
      shippedAt:
        order.orderStatus === 'shipped'
          ? order.trackingInfo?.shippedAt || now
          : order.trackingInfo?.shippedAt,
    };

    const noteParts = [`Shipped via ${carrier} (Tracking ID: ${trackingNumber})`];
    if (shippingNote) noteParts.push(shippingNote);

    order.statusHistory = [
      ...(order.statusHistory || []),
      {
        status: order.orderStatus,
        timestamp: now,
        note: noteParts.join(' — '),
        reason: shippingNote || 'Courier tracking updated',
        actor: 'admin',
        adminActor,
      },
    ];
  });
};

export const decideAdminCancellation = async (orderNumber, { decision, note }, adminUser) => {
  const adminActor = buildAdminActorSnapshot(adminUser);
  const now = new Date();

  return mutateOrderRecord(orderNumber, async (order) => {
    const canApproveFrom = ['pending_payment', 'confirmed', 'processing', 'packed'];
    if (decision === 'approve') {
      if (order.orderStatus === 'cancelled') {
        order.cancellationInfo = {
          ...(order.cancellationInfo || {}),
          requestStatus: 'approved',
          decisionNote: note,
          decidedAt: now,
          decidedBy: adminActor?.name || 'Admin',
        };
      } else if (canApproveFrom.includes(order.orderStatus)) {
        if (order.paymentStatus === 'paid') {
          await restoreOrderCatalogStock(order.items || [], {
            orderNumber,
            movementType: 'order_cancellation_restore',
            actor: adminActor,
            reason: `Approved cancellation (${orderNumber}): ${note}`,
          });
        }
        order.orderStatus = 'cancelled';
        order.cancellationInfo = {
          ...(order.cancellationInfo || {}),
          cancelledAt: now,
          requestStatus: 'approved',
          reason: order.cancellationInfo?.reason || note,
          decisionNote: note,
          decidedAt: now,
          decidedBy: adminActor?.name || 'Admin',
          refundStatus:
            order.paymentStatus === 'paid' ? 'pending_gateway_review' : 'not_applicable',
        };
      } else {
        throw new ApiError(
          409,
          `Order in status '${order.orderStatus}' cannot be approved for cancellation.`
        );
      }

      order.statusHistory = [
        ...(order.statusHistory || []),
        {
          status: 'cancelled',
          timestamp: now,
          note: `Cancellation approved: ${note}`,
          reason: note,
          actor: 'admin',
          adminActor,
        },
      ];
      return;
    }

    if (decision === 'reject') {
      if (order.orderStatus === 'cancelled' || order.cancellationInfo?.requestStatus !== 'requested') {
        throw new ApiError(
          409,
          'Only pending customer cancellation requests on active orders can be rejected.'
        );
      }
      order.cancellationInfo = {
        ...(order.cancellationInfo || {}),
        requestStatus: 'rejected',
        decisionNote: note,
        decidedAt: now,
        decidedBy: adminActor?.name || 'Admin',
      };
      order.statusHistory = [
        ...(order.statusHistory || []),
        {
          status: order.orderStatus,
          timestamp: now,
          note: `Cancellation request declined: ${note}`,
          reason: note,
          actor: 'admin',
          adminActor,
        },
      ];
      return;
    }

    throw new ApiError(400, 'Invalid cancellation decision. Use approve or reject.');
  });
};

export const decideAdminReturn = async (orderNumber, { decision, note }, adminUser) => {
  const adminActor = buildAdminActorSnapshot(adminUser);
  const now = new Date();

  return mutateOrderRecord(orderNumber, async (order) => {
    const curStatus = order.orderStatus;

    if (decision === 'approve') {
      if (curStatus !== 'return_requested' && order.returnInfo?.status !== 'requested') {
        throw new ApiError(
          409,
          'Only orders with a submitted customer return request can be approved.'
        );
      }
      order.orderStatus = 'return_approved';
      order.returnInfo = {
        ...(order.returnInfo || {}),
        status: 'approved',
        decisionNote: note,
        decidedAt: now,
        decidedBy: adminActor?.name || 'Admin',
      };
      order.statusHistory = [
        ...(order.statusHistory || []),
        {
          status: 'return_approved',
          timestamp: now,
          note: `Return approved: ${note}`,
          reason: note,
          actor: 'admin',
          adminActor,
        },
      ];
      return;
    }

    if (decision === 'reject') {
      if (!['return_requested', 'return_approved'].includes(curStatus)) {
        throw new ApiError(409, 'Only active return requests can be rejected.');
      }
      order.orderStatus = 'return_rejected';
      order.returnInfo = {
        ...(order.returnInfo || {}),
        status: 'rejected',
        decisionNote: note,
        decidedAt: now,
        decidedBy: adminActor?.name || 'Admin',
      };
      order.statusHistory = [
        ...(order.statusHistory || []),
        {
          status: 'return_rejected',
          timestamp: now,
          note: `Return declined: ${note}`,
          reason: note,
          actor: 'admin',
          adminActor,
        },
      ];
      return;
    }

    if (decision === 'complete') {
      if (!['return_approved', 'return_requested'].includes(curStatus)) {
        throw new ApiError(409, 'Only approved or requested returns can be marked as returned.');
      }
      await restoreOrderCatalogStock(order.items || [], {
        orderNumber,
        movementType: 'order_return_restore',
        actor: adminActor,
        reason: `Return received & completed (${orderNumber}): ${note}`,
      });
      order.orderStatus = 'returned';
      order.returnInfo = {
        ...(order.returnInfo || {}),
        status: 'completed',
        decisionNote: note || order.returnInfo?.decisionNote || 'Returned item received & verified',
        decidedAt: order.returnInfo?.decidedAt || now,
        decidedBy: order.returnInfo?.decidedBy || adminActor?.name || 'Admin',
      };
      if (order.paymentStatus === 'paid') {
        order.cancellationInfo = {
          ...(order.cancellationInfo || {}),
          refundStatus:
            order.cancellationInfo?.refundStatus === 'refunded'
              ? 'refunded'
              : 'pending_gateway_review',
        };
      }
      order.statusHistory = [
        ...(order.statusHistory || []),
        {
          status: 'returned',
          timestamp: now,
          note: `Return completed & stock inspected: ${note}`,
          reason: note,
          actor: 'admin',
          adminActor,
        },
      ];
      return;
    }

    throw new ApiError(400, 'Unsupported return decision.');
  });
};

export const initiateAdminRazorpayRefund = async (
  orderNumber,
  { amountInr, note = '' },
  adminUser
) => {
  if (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_ID.startsWith('rzp_live_')) {
    throw new ApiError(
      403,
      'Live Razorpay mode is restricted. Only Razorpay test-mode refunds are permitted.'
    );
  }

  if (!isRazorpayConfigured()) {
    throw new ApiError(
      503,
      'Razorpay test credentials are not configured on the server. Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET before initiating refunds.'
    );
  }

  const num = String(orderNumber).trim().toUpperCase();
  const detail = await getAdminOrderDetail(num);
  const order = detail.order;

  if (!['cancelled', 'returned', 'return_approved'].includes(order.orderStatus)) {
    throw new ApiError(
      409,
      'Refunds can only be initiated for cancelled, return-approved, or returned orders.'
    );
  }

  if (order.paymentStatus === 'refunded' || order.cancellationInfo?.refundStatus === 'refunded') {
    throw new ApiError(409, 'This order has already been refunded.');
  }

  if (order.cancellationInfo?.refundStatus === 'initiated') {
    throw new ApiError(409, 'A Razorpay refund request is already in progress for this order.');
  }

  if (order.paymentStatus !== 'paid' || !order.razorpayPaymentId) {
    throw new ApiError(
      409,
      'Cannot initiate Razorpay refund without a verified paid transaction ID.'
    );
  }

  const targetAmountInr = Number(amountInr || order.pricing?.totalAmountInr || 0);
  if (targetAmountInr <= 0 || targetAmountInr > Number(order.pricing?.totalAmountInr || 0)) {
    throw new ApiError(400, 'Refund amount exceeds or is invalid for this order total.');
  }

  const razorpay = getRazorpayClient();
  let refundResponse;
  try {
    refundResponse = await razorpay.payments.refund(order.razorpayPaymentId, {
      amount: Math.round(targetAmountInr * 100),
      speed: 'normal',
      notes: {
        orderNumber: num,
        initiatedBy: adminUser?.email || 'admin',
        reason: note || 'Admin refund initiation',
      },
    });
  } catch (err) {
    const gatewayMsg =
      err?.error?.description || err?.message || 'Razorpay gateway rejected the refund request.';
    throw new ApiError(502, `Razorpay refund error: ${gatewayMsg}`);
  }

  const adminActor = buildAdminActorSnapshot(adminUser);
  const now = new Date();
  const isConfirmedProcessed = refundResponse?.status === 'processed';
  const nextRefundStatus = isConfirmedProcessed ? 'refunded' : 'initiated';

  await mutateOrderRecord(num, async (doc) => {
    doc.cancellationInfo = {
      ...(doc.cancellationInfo || {}),
      refundStatus: nextRefundStatus,
      refundId: refundResponse?.id || '',
      refundAmountInr: targetAmountInr,
      refundInitiatedAt: now,
      refundCompletedAt: isConfirmedProcessed ? now : undefined,
      refundHistory: [
        ...(doc.cancellationInfo?.refundHistory || []),
        {
          refundId: refundResponse?.id || '',
          amountInr: targetAmountInr,
          status: refundResponse?.status || 'pending',
          gatewayMode: 'test',
          note: note || `Razorpay refund ${refundResponse?.status || 'initiated'}`,
          timestamp: now,
          actor: adminActor?.email || 'admin',
        },
      ],
    };

    if (isConfirmedProcessed) {
      doc.paymentStatus = 'refunded';
    }

    doc.statusHistory = [
      ...(doc.statusHistory || []),
      {
        status: doc.orderStatus,
        timestamp: now,
        note: isConfirmedProcessed
          ? `Razorpay refund confirmed (${refundResponse.id}) for INR ${targetAmountInr}.`
          : `Razorpay refund submitted (${refundResponse?.id || 'pending'}); awaiting gateway confirmation.`,
        reason: note || 'Razorpay refund update',
        actor: 'admin',
        adminActor,
      },
    ];
  });

  if (isConfirmedProcessed) {
    if (!isDbReady() && order.razorpayOrderId) {
      const pmt = devStore.payments.get(order.razorpayOrderId);
      if (pmt) pmt.status = 'refunded';
    } else if (isDbReady()) {
      await Payment.updateOne({ orderNumber: num }, { $set: { status: 'refunded' } });
    }
  }

  return getAdminOrderDetail(num);
};

export const updateAdminOrder = async (orderNumber, payload, adminUser = null) => {
  const num = String(orderNumber).trim().toUpperCase();
  const adminActor = buildAdminActorSnapshot(adminUser);

  const applyMutation = (order) => {
    const nextHistory = [...(order.statusHistory || [])];
    const notes = [];

    if (payload.orderStatus && payload.orderStatus !== order.orderStatus) {
      const allowed = ORDER_TRANSITIONS[order.orderStatus] || [];
      if (!allowed.includes(payload.orderStatus)) {
        throw new ApiError(
          409,
          `Invalid order transition from '${order.orderStatus}' to '${payload.orderStatus}'.`
        );
      }
      order.orderStatus = payload.orderStatus;
      notes.push(`Status changed to ${payload.orderStatus}`);
      if (payload.orderStatus === 'delivered' && !order.deliveredAt) {
        order.deliveredAt = new Date();
      }
      if (payload.orderStatus === 'cancelled') {
        order.cancellationInfo = {
          ...(order.cancellationInfo || {}),
          cancelledAt: order.cancellationInfo?.cancelledAt || new Date(),
          requestStatus: 'approved',
          reason: payload.note || order.cancellationInfo?.reason || 'Updated by store admin',
          refundStatus:
            order.cancellationInfo?.refundStatus === 'refunded'
              ? 'refunded'
              : order.paymentStatus === 'paid'
                ? 'pending_gateway_review'
                : 'not_applicable',
        };
      }
    }

    if (payload.returnStatus) {
      order.returnInfo = {
        ...(order.returnInfo || {}),
        status: payload.returnStatus,
        requestedAt: order.returnInfo?.requestedAt || new Date(),
      };
      if (payload.returnStatus === 'completed') {
        order.orderStatus = 'returned';
      }
      notes.push(`Return status: ${payload.returnStatus}`);
    }

    if (
      payload.carrier !== undefined ||
      payload.trackingNumber !== undefined ||
      payload.trackingUrl !== undefined ||
      payload.shippingNote !== undefined
    ) {
      order.trackingInfo = {
        carrier: payload.carrier ?? order.trackingInfo?.carrier ?? '',
        trackingNumber: payload.trackingNumber ?? order.trackingInfo?.trackingNumber ?? '',
        trackingUrl: payload.trackingUrl ?? order.trackingInfo?.trackingUrl ?? '',
        shippingNote: payload.shippingNote ?? order.trackingInfo?.shippingNote ?? '',
        shippedAt: order.trackingInfo?.shippedAt,
      };
      if (order.trackingInfo.trackingNumber) {
        notes.push(
          `Tracking updated (${order.trackingInfo.carrier || 'Courier'}: ${order.trackingInfo.trackingNumber})`
        );
      }
    }

    if (payload.note || payload.reason || notes.length > 0) {
      nextHistory.push({
        status: order.orderStatus,
        timestamp: new Date(),
        note: payload.note || payload.reason || notes.join(' · '),
        reason: payload.reason || payload.note || notes.join(' · '),
        actor: 'admin',
        adminActor,
      });
      order.statusHistory = nextHistory;
    }

    order.updatedAt = new Date();
    return order;
  };

  if (!isDbReady()) {
    const order = devStore.orders.get(num);
    if (!order) throw new ApiError(404, `Order '${num}' not found.`);
    applyMutation(order);
    return getAdminOrderDetail(num);
  }

  const orderDoc = await Order.findOne({ orderNumber: num });
  if (!orderDoc) throw new ApiError(404, `Order '${num}' not found.`);
  applyMutation(orderDoc);
  await orderDoc.save();
  return getAdminOrderDetail(num);
};

export const listAdminCustomers = async ({ search = '' } = {}) => {
  const q = String(search || '').trim().toLowerCase();
  let users = [];
  let orders = [];

  if (!isDbReady()) {
    users = Array.from(devStore.users.values()).filter((u) => u.role !== 'admin');
    orders = Array.from(devStore.orders.values());
  } else {
    [users, orders] = await Promise.all([
      User.find({ role: { $ne: 'admin' } }).sort({ createdAt: -1 }).lean(),
      Order.find({}).select('user orderNumber pricing paymentStatus orderStatus createdAt').lean(),
    ]);
  }

  const statsMap = new Map();
  for (const o of orders) {
    const uid = String(o.user);
    const cur = statsMap.get(uid) || { orderCount: 0, totalSpentInr: 0, orders: [] };
    cur.orderCount += 1;
    if (o.paymentStatus === 'paid' && o.orderStatus !== 'cancelled') {
      cur.totalSpentInr += Number(o.pricing?.totalAmountInr || 0);
    }
    cur.orders.push({
      orderNumber: o.orderNumber,
      orderStatus: o.orderStatus,
      paymentStatus: o.paymentStatus,
      totalAmountInr: o.pricing?.totalAmountInr || 0,
      createdAt: o.createdAt,
    });
    statsMap.set(uid, cur);
  }

  return users
    .map((u) => {
      const safe = sanitizeUser(u);
      const st = statsMap.get(safe.id) || { orderCount: 0, totalSpentInr: 0, orders: [] };
      return {
        ...safe,
        blockedReason: u.blockedReason || '',
        lastLoginAt: u.lastLoginAt || null,
        orderCount: st.orderCount,
        totalSpentInr: st.totalSpentInr,
        recentOrders: st.orders.slice(0, 5),
      };
    })
    .filter((c) => {
      if (!q) return true;
      return `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(q);
    });
};

export const setCustomerBlockedState = async (customerId, { isBlocked, blockedReason = '' }) => {
  if (!isDbReady()) {
    const user = devStore.users.get(String(customerId));
    if (!user || user.role === 'admin') throw new ApiError(404, 'Customer account not found.');
    user.isBlocked = Boolean(isBlocked);
    user.blockedReason = isBlocked ? blockedReason : '';
    return sanitizeUser(user);
  }

  const user = await User.findById(customerId);
  if (!user || user.role === 'admin') throw new ApiError(404, 'Customer account not found.');
  user.isBlocked = Boolean(isBlocked);
  user.blockedReason = isBlocked ? blockedReason : '';
  await user.save();
  return sanitizeUser(user);
};

export const listAdminCoupons = async () => {
  if (!isDbReady()) {
    return Array.from(adminMemoryStore.coupons.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }
  return Coupon.find({}).sort({ createdAt: -1 }).lean();
};

export const saveAdminCoupon = async (payload, existingId = null) => {
  const code = String(payload.code).trim().toUpperCase();
  const expiresAt = payload.expiresAt ? new Date(payload.expiresAt) : null;

  if (!isDbReady()) {
    if (!existingId && Array.from(adminMemoryStore.coupons.values()).some((c) => c.code === code)) {
      throw new ApiError(409, `Coupon code '${code}' already exists.`);
    }
    const existing = existingId
      ? Array.from(adminMemoryStore.coupons.values()).find((c) => String(c._id) === String(existingId))
      : null;
    if (existingId && !existing) throw new ApiError(404, 'Coupon not found.');

    if (existing) {
      adminMemoryStore.coupons.delete(existing.code);
      const updated = { ...existing, ...payload, code, expiresAt, updatedAt: new Date() };
      adminMemoryStore.coupons.set(code, updated);
      return updated;
    }

    const created = {
      _id: newDevId(),
      ...payload,
      code,
      expiresAt,
      usedCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    adminMemoryStore.coupons.set(code, created);
    return created;
  }

  if (!existingId) {
    const dup = await Coupon.findOne({ code }).lean();
    if (dup) throw new ApiError(409, `Coupon code '${code}' already exists.`);
    return Coupon.create({ ...payload, code, expiresAt });
  }
  const updated = await Coupon.findByIdAndUpdate(
    existingId,
    { $set: { ...payload, code, expiresAt } },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new ApiError(404, 'Coupon not found.');
  return updated;
};

export const deleteAdminCoupon = async (couponId) => {
  if (!isDbReady()) {
    const target = Array.from(adminMemoryStore.coupons.values()).find(
      (c) => String(c._id) === String(couponId)
    );
    if (!target) throw new ApiError(404, 'Coupon not found.');
    adminMemoryStore.coupons.delete(target.code);
    return { deleted: true };
  }
  const removed = await Coupon.findByIdAndDelete(couponId).lean();
  if (!removed) throw new ApiError(404, 'Coupon not found.');
  return { deleted: true };
};

export const validateCouponForSubtotal = async ({ code, subtotalInr }) => {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) throw new ApiError(400, 'Coupon code is required.');

  const coupon = !isDbReady()
    ? adminMemoryStore.coupons.get(normalized)
    : await Coupon.findOne({ code: normalized }).lean();

  if (!coupon || !coupon.isActive) {
    throw new ApiError(404, `Coupon '${normalized}' is invalid or inactive.`);
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    throw new ApiError(400, `Coupon '${normalized}' has expired.`);
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    throw new ApiError(400, `Coupon '${normalized}' has reached its redemption limit.`);
  }
  if (subtotalInr < (coupon.minOrderInr || 0)) {
    throw new ApiError(
      400,
      `Minimum order value of INR ${coupon.minOrderInr} required for ${normalized}.`
    );
  }

  let discountInr =
    coupon.discountType === 'percent'
      ? Math.round((subtotalInr * coupon.discountValue) / 100)
      : Number(coupon.discountValue);

  if (coupon.maxDiscountInr > 0) {
    discountInr = Math.min(discountInr, coupon.maxDiscountInr);
  }
  discountInr = Math.min(subtotalInr, Math.max(0, discountInr));

  return {
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discountInr,
    description: coupon.description || '',
  };
};

export const createPublicStockAlert = async (productSlug, { email, name = '', sku }) => {
  const slug = String(productSlug).trim().toLowerCase();
  const normalizedSku = String(sku).trim().toUpperCase();
  const normalizedEmail = String(email).trim().toLowerCase();

  let productName = slug;
  let flavour = '';
  let sizeLabel = '';

  if (!isDbReady()) {
    const prod = adminMemoryStore.products.get(slug);
    if (!prod) throw new ApiError(404, `Product '${slug}' not found.`);
    productName = prod.name;
    const variant = (prod.variants || []).find((v) => String(v.sku).toUpperCase() === normalizedSku);
    if (variant) {
      flavour = variant.flavour;
      sizeLabel = variant.sizeLabel;
    }
    const key = `${normalizedEmail}::${normalizedSku}`;
    const existing = adminMemoryStore.stockAlerts.get(key);
    const entry = {
      _id: existing?._id || newDevId(),
      email: normalizedEmail,
      name,
      productSlug: slug,
      productName,
      sku: normalizedSku,
      flavour,
      sizeLabel,
      status: 'pending',
      createdAt: existing?.createdAt || new Date(),
      updatedAt: new Date(),
    };
    adminMemoryStore.stockAlerts.set(key, entry);
    return entry;
  }

  const prod = await Product.findOne({ slug }).lean();
  if (!prod) throw new ApiError(404, `Product '${slug}' not found.`);
  productName = prod.name;
  const variant = (prod.variants || []).find((v) => String(v.sku).toUpperCase() === normalizedSku);
  if (variant) {
    flavour = variant.flavour;
    sizeLabel = variant.sizeLabel;
  }

  return StockAlertRequest.findOneAndUpdate(
    { email: normalizedEmail, sku: normalizedSku },
    {
      $set: {
        name,
        productSlug: slug,
        productName,
        flavour,
        sizeLabel,
        status: 'pending',
      },
    },
    { upsert: true, new: true, runValidators: true }
  ).lean();
};

export const listAdminStockAlerts = async () => {
  if (!isDbReady()) {
    return Array.from(adminMemoryStore.stockAlerts.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }
  return StockAlertRequest.find({}).sort({ createdAt: -1 }).lean();
};

export const updateAdminStockAlert = async (alertId, { status, notes = '' }) => {
  if (!isDbReady()) {
    const found = Array.from(adminMemoryStore.stockAlerts.values()).find(
      (a) => String(a._id) === String(alertId)
    );
    if (!found) throw new ApiError(404, 'Stock alert request not found.');
    found.status = status;
    found.notes = notes;
    if (status === 'notified') found.notifiedAt = new Date();
    found.updatedAt = new Date();
    return found;
  }

  const updated = await StockAlertRequest.findByIdAndUpdate(
    alertId,
    {
      $set: {
        status,
        notes,
        ...(status === 'notified' ? { notifiedAt: new Date() } : {}),
      },
    },
    { new: true }
  ).lean();
  if (!updated) throw new ApiError(404, 'Stock alert request not found.');
  return updated;
};

export const updateHomepageManagerData = async (payload) => {
  const settingsPatch = {};
  if (payload.announcementMessages !== undefined) {
    settingsPatch.announcementMessages = payload.announcementMessages;
  }
  if (payload.homepageBanners !== undefined) {
    settingsPatch.homepageBanners = payload.homepageBanners;
  }
  if (Object.keys(settingsPatch).length > 0) {
    await updateStoreSettingsData(settingsPatch);
  }

  const applyFlagList = async (slugs, field) => {
    if (!Array.isArray(slugs)) return;
    const set = new Set(slugs.map((s) => String(s).toLowerCase()));
    if (!isDbReady()) {
      for (const prod of adminMemoryStore.products.values()) {
        prod[field] = set.has(prod.slug);
      }
      return;
    }
    await Promise.all([
      Product.updateMany({ slug: { $in: Array.from(set) } }, { $set: { [field]: true } }),
      Product.updateMany({ slug: { $nin: Array.from(set) } }, { $set: { [field]: false } }),
    ]);
  };

  await applyFlagList(payload.featuredSlugs, 'isFeatured');
  await applyFlagList(payload.bestSellerSlugs, 'isBestSeller');
  await applyFlagList(payload.newArrivalSlugs, 'isNewArrival');

  return getStoreSettingsData();
};

export const listAdminActivityLogs = async (limit = 100) => {
  const safeLimit = Math.min(250, Math.max(1, Number(limit) || 100));
  if (!isDbReady()) {
    return adminMemoryStore.activityLogs.slice(0, safeLimit);
  }
  return AdminActivityLog.find({}).sort({ createdAt: -1 }).limit(safeLimit).lean();
};
