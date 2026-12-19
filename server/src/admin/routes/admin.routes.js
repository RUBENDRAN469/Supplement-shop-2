import { Router } from 'express';
import { requireAdmin, requireAdminRoles } from '../../middleware/auth.middleware.js';
import { verifyCsrf } from '../../middleware/csrf.middleware.js';
import { authLimiter } from '../../middleware/rateLimiter.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  adminActivityHandler,
  adminAddCustomerNoteHandler,
  adminAddSupportTicketNoteHandler,
  adminAdjustInventoryHandler,
  adminArchiveProductHandler,
  adminBatchDetailHandler,
  adminBatchMovementsHandler,
  adminBatchStatusHandler,
  adminBatchesSummaryHandler,
  adminBlockCustomerHandler,
  adminCancellationDecisionHandler,
  adminCreateBatchHandler,
  adminCreateBrandHandler,
  adminCreateCategoryHandler,
  adminCreateCouponHandler,
  adminCreateProductHandler,
  adminCreatePurchaseOrderHandler,
  adminCreateSupplierHandler,
  adminCreateSupportTicketHandler,
  adminCustomerInsightsHandler,
  adminCustomerProfileHandler,
  adminDashboardHandler,
  adminDeleteCouponHandler,
  adminDeleteProductHandler,
  adminGetSettingsHandler,
  adminHomepageGetHandler,
  adminHomepageUpdateHandler,
  adminImportProductsCsvHandler,
  adminInitiateRefundHandler,
  adminInventoryHandler,
  adminInventoryMovementsHandler,
  adminInventorySummaryHandler,
  adminListBatchesHandler,
  adminListCouponsHandler,
  adminListCustomersHandler,
  adminListOrdersHandler,
  adminListProductsHandler,
  adminListPurchaseOrdersHandler,
  adminListReviewsHandler,
  adminListSuppliersHandler,
  adminListSupportStaffHandler,
  adminListSupportTicketsHandler,
  adminListTaxonomyHandler,
  adminLoginHandler,
  adminLogoutHandler,
  adminModerateReviewHandler,
  adminOrderDetailHandler,
  adminOrdersSummaryHandler,
  adminPoReportsHandler,
  adminPurchaseOrderDetailHandler,
  adminReceivePurchaseOrderHandler,
  adminReplySupportTicketHandler,
  adminReportsHandler,
  adminReturnDecisionHandler,
  adminSessionHandler,
  adminStockAlertsListHandler,
  adminStockAlertUpdateHandler,
  adminSupplierDetailHandler,
  adminSupplierStatusHandler,
  adminSupportTicketDetailHandler,
  adminTransitionPurchaseOrderHandler,
  adminUpdateBatchHandler,
  adminUpdateBrandHandler,
  adminUpdateCategoryHandler,
  adminUpdateCouponHandler,
  adminUpdateCustomerHandler,
  adminUpdateInventoryHandler,
  adminUpdateOrderHandler,
  adminUpdateOrderShippingHandler,
  adminUpdateOrderStatusHandler,
  adminUpdateProductHandler,
  adminUpdatePurchaseOrderHandler,
  adminUpdateSettingsHandler,
  adminUpdateSupplierHandler,
  adminUpdateSupportTicketHandler,
  adminUploadMediaHandler,
} from '../controllers/admin.controller.js';
import {
  adminBatchCreateSchema,
  adminBatchStatusSchema,
  adminBatchUpdateSchema,
  adminBrandBodySchema,
  adminCategoryBodySchema,
  adminCouponBodySchema,
  adminCustomerBlockSchema,
  adminCustomerNoteSchema,
  adminCustomerUpdateSchema,
  adminHomepageBodySchema,
  adminInventoryUpdateSchema,
  adminLoginSchema,
  adminMediaUploadSchema,
  adminOrderDecisionSchema,
  adminOrderRefundSchema,
  adminOrderShippingSchema,
  adminOrderStatusSchema,
  adminOrderUpdateSchema,
  adminPoBodySchema,
  adminPoReceiveSchema,
  adminPoTransitionSchema,
  adminProductBodySchema,
  adminReviewModerationSchema,
  adminStockAdjustmentSchema,
  adminStockAlertUpdateSchema,
  adminStoreSettingsBodySchema,
  adminSupplierBodySchema,
  adminSupportInternalNoteSchema,
  adminSupportReplySchema,
  adminSupportTicketCreateSchema,
  adminSupportTicketUpdateSchema,
  csvImportBodySchema,
} from '../validators/admin.validator.js';

const router = Router();

const onlyAdmin = requireAdminRoles('admin');
const ordersAccess = requireAdminRoles('admin', 'staff');
const inventoryAccess = requireAdminRoles('admin', 'inventory_manager');
const inventoryReadAccess = requireAdminRoles('admin', 'inventory_manager', 'staff');

// Admin authentication
router.post('/auth/login', authLimiter, validateRequest({ body: adminLoginSchema }), adminLoginHandler);
router.get('/auth/session', requireAdmin, adminSessionHandler);
router.post('/auth/logout', verifyCsrf, requireAdmin, adminLogoutHandler);

// All protected admin endpoints require CSRF verification on state-changing requests
router.use(verifyCsrf);

// Full Dashboard (Admin only)
router.get('/dashboard', onlyAdmin, adminDashboardHandler);

// Order Management (Admin + Staff)
router.get('/orders/summary', ordersAccess, adminOrdersSummaryHandler);
router.get('/orders', ordersAccess, adminListOrdersHandler);
router.get('/orders/:orderNumber', ordersAccess, adminOrderDetailHandler);
router.patch(
  '/orders/:orderNumber',
  ordersAccess,
  validateRequest({ body: adminOrderUpdateSchema }),
  adminUpdateOrderHandler
);
router.patch(
  '/orders/:orderNumber/status',
  ordersAccess,
  validateRequest({ body: adminOrderStatusSchema }),
  adminUpdateOrderStatusHandler
);
router.patch(
  '/orders/:orderNumber/shipping',
  ordersAccess,
  validateRequest({ body: adminOrderShippingSchema }),
  adminUpdateOrderShippingHandler
);
router.post(
  '/orders/:orderNumber/cancellation-decision',
  ordersAccess,
  validateRequest({ body: adminOrderDecisionSchema }),
  adminCancellationDecisionHandler
);
router.post(
  '/orders/:orderNumber/return-decision',
  ordersAccess,
  validateRequest({ body: adminOrderDecisionSchema }),
  adminReturnDecisionHandler
);
router.post(
  '/orders/:orderNumber/refund',
  ordersAccess,
  validateRequest({ body: adminOrderRefundSchema }),
  adminInitiateRefundHandler
);

// Product, Taxonomy & Inventory Management (Admin + Inventory Manager)
router.get('/products', inventoryAccess, adminListProductsHandler);
router.post(
  '/products',
  inventoryAccess,
  validateRequest({ body: adminProductBodySchema }),
  adminCreateProductHandler
);
router.put(
  '/products/:slug',
  inventoryAccess,
  validateRequest({ body: adminProductBodySchema }),
  adminUpdateProductHandler
);
router.patch('/products/:slug/archive', inventoryAccess, adminArchiveProductHandler);
router.delete('/products/:slug', onlyAdmin, adminDeleteProductHandler);
router.post(
  '/products/import-csv',
  inventoryAccess,
  validateRequest({ body: csvImportBodySchema }),
  adminImportProductsCsvHandler
);
router.post(
  '/media/upload',
  inventoryAccess,
  validateRequest({ body: adminMediaUploadSchema }),
  adminUploadMediaHandler
);

router.get('/taxonomy', inventoryReadAccess, adminListTaxonomyHandler);
router.post('/brands', inventoryAccess, validateRequest({ body: adminBrandBodySchema }), adminCreateBrandHandler);
router.put('/brands/:slug', inventoryAccess, validateRequest({ body: adminBrandBodySchema }), adminUpdateBrandHandler);
router.post(
  '/categories',
  inventoryAccess,
  validateRequest({ body: adminCategoryBodySchema }),
  adminCreateCategoryHandler
);
router.put(
  '/categories/:slug',
  inventoryAccess,
  validateRequest({ body: adminCategoryBodySchema }),
  adminUpdateCategoryHandler
);

router.get('/inventory/summary', inventoryReadAccess, adminInventorySummaryHandler);
router.get('/inventory/movements', inventoryReadAccess, adminInventoryMovementsHandler);
router.get('/inventory', inventoryReadAccess, adminInventoryHandler);
router.post(
  '/inventory/adjust',
  inventoryAccess,
  validateRequest({ body: adminStockAdjustmentSchema }),
  adminAdjustInventoryHandler
);
router.patch(
  '/inventory',
  inventoryAccess,
  validateRequest({ body: adminInventoryUpdateSchema }),
  adminUpdateInventoryHandler
);

// Batch Number & Expiry Tracking (Staff: read-only, Inventory Manager + Admin: full)
router.get('/batches/summary', inventoryReadAccess, adminBatchesSummaryHandler);
router.get('/batches/movements', inventoryReadAccess, adminBatchMovementsHandler);
router.get('/batches', inventoryReadAccess, adminListBatchesHandler);
router.get('/batches/:batchId', inventoryReadAccess, adminBatchDetailHandler);
router.post(
  '/batches',
  inventoryAccess,
  validateRequest({ body: adminBatchCreateSchema }),
  adminCreateBatchHandler
);
router.put(
  '/batches/:batchId',
  inventoryAccess,
  validateRequest({ body: adminBatchUpdateSchema }),
  adminUpdateBatchHandler
);
router.patch(
  '/batches/:batchId/status',
  inventoryAccess,
  validateRequest({ body: adminBatchStatusSchema }),
  adminBatchStatusHandler
);

// Supplier & Purchase Order Management (Staff: read-only, Inventory Manager + Admin: manage; Approve/Reject: Admin only)
router.get('/suppliers', inventoryReadAccess, adminListSuppliersHandler);
router.get('/suppliers/:supplierId', inventoryReadAccess, adminSupplierDetailHandler);
router.post(
  '/suppliers',
  inventoryAccess,
  validateRequest({ body: adminSupplierBodySchema }),
  adminCreateSupplierHandler
);
router.put(
  '/suppliers/:supplierId',
  inventoryAccess,
  validateRequest({ body: adminSupplierBodySchema }),
  adminUpdateSupplierHandler
);
router.patch('/suppliers/:supplierId/status', inventoryAccess, adminSupplierStatusHandler);

router.get('/purchase-orders/reports', inventoryReadAccess, adminPoReportsHandler);
router.get('/purchase-orders', inventoryReadAccess, adminListPurchaseOrdersHandler);
router.get('/purchase-orders/:poNumber', inventoryReadAccess, adminPurchaseOrderDetailHandler);
router.post(
  '/purchase-orders',
  inventoryAccess,
  validateRequest({ body: adminPoBodySchema }),
  adminCreatePurchaseOrderHandler
);
router.put(
  '/purchase-orders/:poNumber',
  inventoryAccess,
  validateRequest({ body: adminPoBodySchema }),
  adminUpdatePurchaseOrderHandler
);
router.post(
  '/purchase-orders/:poNumber/transition',
  inventoryAccess,
  validateRequest({ body: adminPoTransitionSchema }),
  adminTransitionPurchaseOrderHandler
);
router.post(
  '/purchase-orders/:poNumber/receive',
  inventoryAccess,
  validateRequest({ body: adminPoReceiveSchema }),
  adminReceivePurchaseOrderHandler
);

router.get('/stock-alerts', inventoryAccess, adminStockAlertsListHandler);
router.patch(
  '/stock-alerts/:alertId',
  inventoryAccess,
  validateRequest({ body: adminStockAlertUpdateSchema }),
  adminStockAlertUpdateHandler
);

// Customer Management & Support (Staff: read customers + full support tickets; Admin: full; Inventory Manager: denied)
const customerSupportAccess = requireAdminRoles('admin', 'staff');

router.get('/customers', customerSupportAccess, adminListCustomersHandler);
router.get('/customers/insights', customerSupportAccess, adminCustomerInsightsHandler);
router.get('/customers/:customerId', customerSupportAccess, adminCustomerProfileHandler);
router.put(
  '/customers/:customerId',
  onlyAdmin,
  validateRequest({ body: adminCustomerUpdateSchema }),
  adminUpdateCustomerHandler
);
router.post(
  '/customers/:customerId/notes',
  onlyAdmin,
  validateRequest({ body: adminCustomerNoteSchema }),
  adminAddCustomerNoteHandler
);
router.patch(
  '/customers/:customerId/block',
  onlyAdmin,
  validateRequest({ body: adminCustomerBlockSchema }),
  adminBlockCustomerHandler
);

router.get('/support/staff-members', customerSupportAccess, adminListSupportStaffHandler);
router.get('/support/tickets', customerSupportAccess, adminListSupportTicketsHandler);
router.get('/support/tickets/:ticketId', customerSupportAccess, adminSupportTicketDetailHandler);
router.post(
  '/support/tickets',
  customerSupportAccess,
  validateRequest({ body: adminSupportTicketCreateSchema }),
  adminCreateSupportTicketHandler
);
router.patch(
  '/support/tickets/:ticketId',
  customerSupportAccess,
  validateRequest({ body: adminSupportTicketUpdateSchema }),
  adminUpdateSupportTicketHandler
);
router.post(
  '/support/tickets/:ticketId/notes',
  customerSupportAccess,
  validateRequest({ body: adminSupportInternalNoteSchema }),
  adminAddSupportTicketNoteHandler
);
router.post(
  '/support/tickets/:ticketId/reply',
  customerSupportAccess,
  validateRequest({ body: adminSupportReplySchema }),
  adminReplySupportTicketHandler
);

router.get('/coupons', onlyAdmin, adminListCouponsHandler);
router.post('/coupons', onlyAdmin, validateRequest({ body: adminCouponBodySchema }), adminCreateCouponHandler);
router.put(
  '/coupons/:couponId',
  onlyAdmin,
  validateRequest({ body: adminCouponBodySchema }),
  adminUpdateCouponHandler
);
router.delete('/coupons/:couponId', onlyAdmin, adminDeleteCouponHandler);

router.get('/reviews', onlyAdmin, adminListReviewsHandler);
router.patch(
  '/reviews/:productSlug/:reviewId',
  onlyAdmin,
  validateRequest({ body: adminReviewModerationSchema }),
  adminModerateReviewHandler
);

router.get('/homepage', onlyAdmin, adminHomepageGetHandler);
router.put('/homepage', onlyAdmin, validateRequest({ body: adminHomepageBodySchema }), adminHomepageUpdateHandler);

router.get('/reports', onlyAdmin, adminReportsHandler);

router.get('/settings', onlyAdmin, adminGetSettingsHandler);
router.put('/settings', onlyAdmin, validateRequest({ body: adminStoreSettingsBodySchema }), adminUpdateSettingsHandler);

router.get('/activity', onlyAdmin, adminActivityHandler);

export default router;
