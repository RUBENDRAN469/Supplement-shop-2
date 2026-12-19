import { apiRequest } from '@/services/apiClient';
import { ensureCsrfToken } from '@/services/authService';

async function adminMutate(endpoint, method, body) {
  await ensureCsrfToken().catch(() => {});
  return apiRequest(endpoint, { method, body });
}

export const adminApi = {
  // Auth
  login: (credentials) => adminMutate('/admin/auth/login', 'POST', credentials),
  getSession: () => apiRequest('/admin/auth/session'),
  logout: () => adminMutate('/admin/auth/logout', 'POST'),

  // Dashboard
  getDashboard: (days = 30) => apiRequest(`/admin/dashboard?days=${days}`),

  // Orders
  getOrdersSummary: () => apiRequest('/admin/orders/summary'),
  listOrders: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    const qs = q.toString();
    return apiRequest(qs ? `/admin/orders?${qs}` : '/admin/orders');
  },
  getOrderDetail: (orderNumber) =>
    apiRequest(`/admin/orders/${encodeURIComponent(orderNumber)}`),
  updateOrder: (orderNumber, payload) =>
    adminMutate(`/admin/orders/${encodeURIComponent(orderNumber)}`, 'PATCH', payload),
  updateOrderStatus: (orderNumber, payload) =>
    adminMutate(`/admin/orders/${encodeURIComponent(orderNumber)}/status`, 'PATCH', payload),
  updateOrderShipping: (orderNumber, payload) =>
    adminMutate(`/admin/orders/${encodeURIComponent(orderNumber)}/shipping`, 'PATCH', payload),
  decideCancellation: (orderNumber, payload) =>
    adminMutate(
      `/admin/orders/${encodeURIComponent(orderNumber)}/cancellation-decision`,
      'POST',
      payload
    ),
  decideReturn: (orderNumber, payload) =>
    adminMutate(`/admin/orders/${encodeURIComponent(orderNumber)}/return-decision`, 'POST', payload),
  initiateOrderRefund: (orderNumber, payload) =>
    adminMutate(`/admin/orders/${encodeURIComponent(orderNumber)}/refund`, 'POST', payload),

  // Products & CSV
  listProducts: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    const qs = q.toString();
    return apiRequest(qs ? `/admin/products?${qs}` : '/admin/products');
  },
  createProduct: (payload) => adminMutate('/admin/products', 'POST', payload),
  updateProduct: (slug, payload) =>
    adminMutate(`/admin/products/${encodeURIComponent(slug)}`, 'PUT', payload),
  toggleArchiveProduct: (slug, isActive) =>
    adminMutate(`/admin/products/${encodeURIComponent(slug)}/archive`, 'PATCH', { isActive }),
  deleteProduct: (slug) =>
    adminMutate(`/admin/products/${encodeURIComponent(slug)}`, 'DELETE'),
  importProductsCsv: (rows, { dryRun = false, confirmOverwrite = false } = {}) =>
    adminMutate('/admin/products/import-csv', 'POST', { rows, dryRun, confirmOverwrite }),
  uploadMedia: (payload) => adminMutate('/admin/media/upload', 'POST', payload),

  // Brands & Categories
  getTaxonomy: () => apiRequest('/admin/taxonomy'),
  createBrand: (payload) => adminMutate('/admin/brands', 'POST', payload),
  updateBrand: (slug, payload) =>
    adminMutate(`/admin/brands/${encodeURIComponent(slug)}`, 'PUT', payload),
  createCategory: (payload) => adminMutate('/admin/categories', 'POST', payload),
  updateCategory: (slug, payload) =>
    adminMutate(`/admin/categories/${encodeURIComponent(slug)}`, 'PUT', payload),

  // Inventory & Batch/Expiry
  getInventorySummary: () => apiRequest('/admin/inventory/summary'),
  listInventory: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    const qs = q.toString();
    return apiRequest(qs ? `/admin/inventory?${qs}` : '/admin/inventory');
  },
  adjustInventory: (payload) => adminMutate('/admin/inventory/adjust', 'POST', payload),
  listStockMovements: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    const qs = q.toString();
    return apiRequest(qs ? `/admin/inventory/movements?${qs}` : '/admin/inventory/movements');
  },
  updateInventory: (payload) => adminMutate('/admin/inventory', 'PATCH', payload),

  // Batches & Expiry Tracking
  getBatchesSummary: () => apiRequest('/admin/batches/summary'),
  listBatches: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    const qs = q.toString();
    return apiRequest(qs ? `/admin/batches?${qs}` : '/admin/batches');
  },
  getBatchDetail: (batchId) => apiRequest(`/admin/batches/${encodeURIComponent(batchId)}`),
  listBatchMovements: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    const qs = q.toString();
    return apiRequest(qs ? `/admin/batches/movements?${qs}` : '/admin/batches/movements');
  },
  createBatch: (payload) => adminMutate('/admin/batches', 'POST', payload),
  updateBatch: (batchId, payload) =>
    adminMutate(`/admin/batches/${encodeURIComponent(batchId)}`, 'PUT', payload),
  setBatchStatus: (batchId, payload) =>
    adminMutate(`/admin/batches/${encodeURIComponent(batchId)}/status`, 'PATCH', payload),

  // Suppliers & Purchase Orders
  listSuppliers: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    const qs = q.toString();
    return apiRequest(qs ? `/admin/suppliers?${qs}` : '/admin/suppliers');
  },
  getSupplierDetail: (supplierId) =>
    apiRequest(`/admin/suppliers/${encodeURIComponent(supplierId)}`),
  createSupplier: (payload) => adminMutate('/admin/suppliers', 'POST', payload),
  updateSupplier: (supplierId, payload) =>
    adminMutate(`/admin/suppliers/${encodeURIComponent(supplierId)}`, 'PUT', payload),
  setSupplierStatus: (supplierId, status) =>
    adminMutate(`/admin/suppliers/${encodeURIComponent(supplierId)}/status`, 'PATCH', { status }),

  getProcurementReports: () => apiRequest('/admin/purchase-orders/reports'),
  listPurchaseOrders: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    const qs = q.toString();
    return apiRequest(qs ? `/admin/purchase-orders?${qs}` : '/admin/purchase-orders');
  },
  getPurchaseOrderDetail: (poNumber) =>
    apiRequest(`/admin/purchase-orders/${encodeURIComponent(poNumber)}`),
  createPurchaseOrder: (payload) => adminMutate('/admin/purchase-orders', 'POST', payload),
  updatePurchaseOrder: (poNumber, payload) =>
    adminMutate(`/admin/purchase-orders/${encodeURIComponent(poNumber)}`, 'PUT', payload),
  transitionPurchaseOrder: (poNumber, payload) =>
    adminMutate(
      `/admin/purchase-orders/${encodeURIComponent(poNumber)}/transition`,
      'POST',
      payload
    ),
  receivePurchaseOrderGoods: (poNumber, payload) =>
    adminMutate(`/admin/purchase-orders/${encodeURIComponent(poNumber)}/receive`, 'POST', payload),

  // Customers & Customer Support
  listCustomers: (params = {}) => {
    if (typeof params === 'string') {
      return apiRequest(
        params ? `/admin/customers?search=${encodeURIComponent(params)}` : '/admin/customers'
      );
    }
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    const qs = q.toString();
    return apiRequest(qs ? `/admin/customers?${qs}` : '/admin/customers');
  },
  getCustomerInsights: (days = '30') =>
    apiRequest(`/admin/customers/insights?days=${encodeURIComponent(days)}`),
  getCustomerProfile: (customerId) =>
    apiRequest(`/admin/customers/${encodeURIComponent(customerId)}`),
  updateCustomerProfile: (customerId, payload) =>
    adminMutate(`/admin/customers/${encodeURIComponent(customerId)}`, 'PUT', payload),
  addCustomerNote: (customerId, payload) =>
    adminMutate(`/admin/customers/${encodeURIComponent(customerId)}/notes`, 'POST', payload),
  setCustomerBlocked: (customerId, payload) =>
    adminMutate(`/admin/customers/${encodeURIComponent(customerId)}/block`, 'PATCH', payload),

  listSupportStaff: () => apiRequest('/admin/support/staff-members'),
  listSupportTickets: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    const qs = q.toString();
    return apiRequest(qs ? `/admin/support/tickets?${qs}` : '/admin/support/tickets');
  },
  getSupportTicketDetail: (ticketId) =>
    apiRequest(`/admin/support/tickets/${encodeURIComponent(ticketId)}`),
  createSupportTicket: (payload) => adminMutate('/admin/support/tickets', 'POST', payload),
  updateSupportTicket: (ticketId, payload) =>
    adminMutate(`/admin/support/tickets/${encodeURIComponent(ticketId)}`, 'PATCH', payload),
  addSupportTicketNote: (ticketId, payload) =>
    adminMutate(`/admin/support/tickets/${encodeURIComponent(ticketId)}/notes`, 'POST', payload),
  replySupportTicket: (ticketId, payload) =>
    adminMutate(`/admin/support/tickets/${encodeURIComponent(ticketId)}/reply`, 'POST', payload),

  // Coupons
  listCoupons: () => apiRequest('/admin/coupons'),
  createCoupon: (payload) => adminMutate('/admin/coupons', 'POST', payload),
  updateCoupon: (couponId, payload) =>
    adminMutate(`/admin/coupons/${encodeURIComponent(couponId)}`, 'PUT', payload),
  deleteCoupon: (couponId) =>
    adminMutate(`/admin/coupons/${encodeURIComponent(couponId)}`, 'DELETE'),

  // Reviews
  listReviews: () => apiRequest('/admin/reviews'),
  moderateReview: (productSlug, reviewId, payload) =>
    adminMutate(
      `/admin/reviews/${encodeURIComponent(productSlug)}/${encodeURIComponent(reviewId)}`,
      'PATCH',
      payload
    ),

  // Homepage
  getHomepage: () => apiRequest('/admin/homepage'),
  updateHomepage: (payload) => adminMutate('/admin/homepage', 'PUT', payload),

  // Stock Alerts
  listStockAlerts: () => apiRequest('/admin/stock-alerts'),
  updateStockAlert: (alertId, payload) =>
    adminMutate(`/admin/stock-alerts/${encodeURIComponent(alertId)}`, 'PATCH', payload),

  // Reports & Settings & Activity
  getReports: () => apiRequest('/admin/reports'),
  getSettings: () => apiRequest('/admin/settings'),
  updateSettings: (payload) => adminMutate('/admin/settings', 'PUT', payload),
  listActivity: (limit = 120) => apiRequest(`/admin/activity?limit=${limit}`),
};
