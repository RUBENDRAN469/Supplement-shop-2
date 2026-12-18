import crypto from 'node:crypto';

/**
 * Isolated in-memory fallback store used exclusively in non-production
 * when MONGODB_URI is not running. Never used in NODE_ENV === 'production'.
 */
const devUsers = new Map(); // id -> user record
const devUserEmailIndex = new Map(); // lowercase email -> id
const devAddresses = new Map(); // userId -> array of address records
const devCarts = new Map(); // userId -> array of cart items
const devWishlists = new Map(); // userId -> array of product slugs
const devOrders = new Map(); // orderNumber -> order record
const devIdempotencyOrders = new Map(); // `${userId}::${idempotencyKey}` -> orderNumber
const devRazorpayOrders = new Map(); // razorpayOrderId -> orderNumber
const devPayments = new Map(); // razorpayOrderId -> payment record
const devWebhookEvents = new Set(); // processed webhook event keys
const devStockSold = new Map(); // `${slug}::${sku}` -> decremented qty

export const newDevId = () => crypto.randomBytes(12).toString('hex');

export const devStore = {
  users: devUsers,
  emailIndex: devUserEmailIndex,
  addresses: devAddresses,
  carts: devCarts,
  wishlists: devWishlists,
  orders: devOrders,
  idempotencyOrders: devIdempotencyOrders,
  razorpayOrders: devRazorpayOrders,
  payments: devPayments,
  webhookEvents: devWebhookEvents,
  stockSold: devStockSold,
  reset() {
    devUsers.clear();
    devUserEmailIndex.clear();
    devAddresses.clear();
    devCarts.clear();
    devWishlists.clear();
    devOrders.clear();
    devIdempotencyOrders.clear();
    devRazorpayOrders.clear();
    devPayments.clear();
    devWebhookEvents.clear();
    devStockSold.clear();
  },
};
