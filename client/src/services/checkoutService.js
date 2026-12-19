import { apiRequest } from './apiClient';

export async function fetchCheckoutSummary() {
  const res = await apiRequest('/checkout/summary');
  return res.data;
}

export async function validateCheckoutCoupon(payload) {
  const res = await apiRequest('/checkout/validate-coupon', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function createCheckoutOrder(payload) {
  const res = await apiRequest('/checkout/orders', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function verifyRazorpayPayment(payload) {
  const res = await apiRequest('/payments/razorpay/verify', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function recordRazorpayFailure(payload) {
  const res = await apiRequest('/payments/razorpay/failure', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function fetchCustomerOrders(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'all') {
      sp.set(k, String(v));
    }
  });
  const qs = sp.toString();
  const res = await apiRequest(qs ? `/orders?${qs}` : '/orders');
  return {
    orders: res.data?.orders || [],
    pagination: res.meta || { page: 1, limit: 8, total: 0, totalPages: 1 },
  };
}

export async function fetchCustomerOrderByNumber(orderNumber) {
  const res = await apiRequest(`/orders/${encodeURIComponent(orderNumber)}`);
  return {
    order: res.data.order,
    eligibility: res.data.eligibility,
  };
}

export async function cancelCustomerOrder(orderNumber, reason) {
  const res = await apiRequest(`/orders/${encodeURIComponent(orderNumber)}/cancel`, {
    method: 'POST',
    body: { reason },
  });
  return res.data;
}

export async function requestCustomerReturn(orderNumber, reason) {
  const res = await apiRequest(`/orders/${encodeURIComponent(orderNumber)}/return-request`, {
    method: 'POST',
    body: { reason },
  });
  return res.data;
}

export async function fetchOrderInvoice(orderNumber) {
  const res = await apiRequest(`/orders/${encodeURIComponent(orderNumber)}/invoice`);
  return res.data.invoice;
}

export async function buyAgainOrder(orderNumber) {
  const res = await apiRequest(`/orders/${encodeURIComponent(orderNumber)}/buy-again`, {
    method: 'POST',
  });
  return res.data;
}
