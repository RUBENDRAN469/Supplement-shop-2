import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { getDashboardAnalytics, getAdminReportsData } from '../services/adminAnalytics.service.js';
import {
  createAdminBatch,
  getAdminBatchDetail,
  getBatchSummaryAndReports,
  listAdminBatches,
  listAdminBatchMovements,
  setAdminBatchStatus,
  updateAdminBatch,
} from '../services/adminBatch.service.js';
import {
  createAdminPurchaseOrder,
  getAdminPurchaseOrderDetail,
  getAdminSupplierDetail,
  getProcurementSummaryAndReports,
  listAdminPurchaseOrders,
  listAdminSuppliers,
  receivePurchaseOrderGoods,
  saveAdminSupplier,
  setAdminSupplierStatus,
  transitionAdminPurchaseOrder,
  updateAdminPurchaseOrder,
} from '../services/adminProcurement.service.js';
import { loginAdmin, logoutAdmin, recordAdminActivity } from '../services/adminAuth.service.js';
import {
  addAdminCustomerNote,
  addSupportTicketInternalNote,
  createSupportTicket,
  getAdminCustomerProfile,
  getCustomerInsightsAnalytics,
  getSupportTicketDetail,
  listAdminCustomersPaginated,
  listSupportStaffMembers,
  listSupportTickets,
  replyToSupportTicket,
  updateAdminCustomerProfile,
  updateSupportTicket,
} from '../services/adminCustomerSupport.service.js';
import {
  adjustAdminInventoryStock,
  deleteAdminProduct,
  getAdminInventorySummary,
  importCatalogCsvRows,
  listAdminBrandsAndCategories,
  listAdminInventoryPaginated,
  listAdminProducts,
  listAdminProductsPaginated,
  listAdminReviews,
  listAdminStockMovements,
  moderateAdminReview,
  saveAdminBrand,
  saveAdminCategory,
  saveAdminProduct,
  toggleArchiveProduct,
  updateInventoryVariant,
  uploadAdminMedia,
} from '../services/adminCatalog.service.js';
import {
  decideAdminCancellation,
  decideAdminReturn,
  deleteAdminCoupon,
  getAdminOrderDetail,
  getAdminOrdersSummary,
  getStoreSettingsData,
  initiateAdminRazorpayRefund,
  listAdminActivityLogs,
  listAdminCoupons,
  listAdminCustomers,
  listAdminOrders,
  listAdminStockAlerts,
  saveAdminCoupon,
  setCustomerBlockedState,
  updateAdminOrder,
  updateAdminOrderShipping,
  updateAdminOrderStatus,
  updateAdminStockAlert,
  updateHomepageManagerData,
  updateStoreSettingsData,
} from '../services/adminOperations.service.js';

const getIp = (req) => req.ip || req.headers['x-forwarded-for'] || '';

export const adminLoginHandler = asyncHandler(async (req, res) => {
  const result = await loginAdmin(req.body, res, { ipAddress: getIp(req) });
  return res.status(200).json(new ApiResponse(200, 'Administrator login successful', result));
});

export const adminSessionHandler = asyncHandler(async (req, res) => {
  return res
    .status(200)
    .json(new ApiResponse(200, 'Administrator session active', { admin: req.user }));
});

export const adminLogoutHandler = asyncHandler(async (req, res) => {
  const result = await logoutAdmin(req.user, res, { ipAddress: getIp(req) });
  return res.status(200).json(new ApiResponse(200, 'Administrator logged out', result));
});

export const adminDashboardHandler = asyncHandler(async (req, res) => {
  const data = await getDashboardAnalytics(req.query.days);
  return res.status(200).json(new ApiResponse(200, 'Dashboard analytics retrieved', data));
});

export const adminListOrdersHandler = asyncHandler(async (req, res) => {
  const result = await listAdminOrders(req.query);
  return res
    .status(200)
    .json(new ApiResponse(200, 'Orders retrieved', result.items, result.meta));
});

export const adminOrdersSummaryHandler = asyncHandler(async (_req, res) => {
  const summary = await getAdminOrdersSummary();
  return res.status(200).json(new ApiResponse(200, 'Order summary retrieved', summary));
});

export const adminOrderDetailHandler = asyncHandler(async (req, res) => {
  const result = await getAdminOrderDetail(req.params.orderNumber);
  return res.status(200).json(new ApiResponse(200, 'Order details retrieved', result));
});

export const adminUpdateOrderHandler = asyncHandler(async (req, res) => {
  const result = await updateAdminOrder(req.params.orderNumber, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'order_updated',
    module: 'orders',
    targetId: req.params.orderNumber,
    targetLabel: req.params.orderNumber,
    details: JSON.stringify(req.body),
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Order updated', result));
});

export const adminUpdateOrderStatusHandler = asyncHandler(async (req, res) => {
  const result = await updateAdminOrderStatus(req.params.orderNumber, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'order_status_updated',
    module: 'orders',
    targetId: req.params.orderNumber,
    targetLabel: `${req.params.orderNumber} -> ${req.body.orderStatus}`,
    details: req.body.reason,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Order status updated', result));
});

export const adminUpdateOrderShippingHandler = asyncHandler(async (req, res) => {
  const result = await updateAdminOrderShipping(req.params.orderNumber, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'order_shipping_updated',
    module: 'orders',
    targetId: req.params.orderNumber,
    targetLabel: `${req.body.carrier}: ${req.body.trackingNumber}`,
    details: req.body.shippingNote || '',
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Shipping information updated', result));
});

export const adminCancellationDecisionHandler = asyncHandler(async (req, res) => {
  const result = await decideAdminCancellation(req.params.orderNumber, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: `cancellation_${req.body.decision}`,
    module: 'orders',
    targetId: req.params.orderNumber,
    targetLabel: req.params.orderNumber,
    details: req.body.note,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Cancellation decision saved', result));
});

export const adminReturnDecisionHandler = asyncHandler(async (req, res) => {
  const result = await decideAdminReturn(req.params.orderNumber, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: `return_${req.body.decision}`,
    module: 'orders',
    targetId: req.params.orderNumber,
    targetLabel: req.params.orderNumber,
    details: req.body.note,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Return decision saved', result));
});

export const adminInitiateRefundHandler = asyncHandler(async (req, res) => {
  const result = await initiateAdminRazorpayRefund(req.params.orderNumber, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'razorpay_refund_initiated',
    module: 'orders',
    targetId: req.params.orderNumber,
    targetLabel: req.params.orderNumber,
    details: JSON.stringify({ amountInr: req.body.amountInr, note: req.body.note }),
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Razorpay refund processed', result));
});

export const adminListProductsHandler = asyncHandler(async (req, res) => {
  const result = await listAdminProductsPaginated(req.query);
  return res.status(200).json(new ApiResponse(200, 'Products retrieved', result.items, result.meta));
});

export const adminCreateProductHandler = asyncHandler(async (req, res) => {
  const product = await saveAdminProduct(req.body, null, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'product_created',
    module: 'products',
    targetId: product.slug,
    targetLabel: product.name,
    ipAddress: getIp(req),
  });
  return res.status(201).json(new ApiResponse(201, 'Product created', product));
});

export const adminUpdateProductHandler = asyncHandler(async (req, res) => {
  const product = await saveAdminProduct(req.body, req.params.slug, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'product_updated',
    module: 'products',
    targetId: product.slug,
    targetLabel: product.name,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Product updated', product));
});

export const adminDeleteProductHandler = asyncHandler(async (req, res) => {
  const result = await deleteAdminProduct(req.params.slug);
  await recordAdminActivity({
    admin: req.user,
    action: 'product_deleted',
    module: 'products',
    targetId: req.params.slug,
    targetLabel: req.params.slug,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Product deleted', result));
});

export const adminUploadMediaHandler = asyncHandler(async (req, res) => {
  const uploaded = await uploadAdminMedia(req.body);
  await recordAdminActivity({
    admin: req.user,
    action: 'media_uploaded',
    module: 'products',
    targetId: uploaded.publicId,
    targetLabel: req.body.folder || 'products',
    ipAddress: getIp(req),
  });
  return res.status(201).json(new ApiResponse(201, 'Image uploaded to Cloudinary', uploaded));
});

export const adminArchiveProductHandler = asyncHandler(async (req, res) => {
  const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : false;
  const product = await toggleArchiveProduct(req.params.slug, isActive);
  await recordAdminActivity({
    admin: req.user,
    action: isActive ? 'product_restored' : 'product_archived',
    module: 'products',
    targetId: product.slug,
    targetLabel: product.name,
    ipAddress: getIp(req),
  });
  return res
    .status(200)
    .json(new ApiResponse(200, isActive ? 'Product restored' : 'Product archived', product));
});

export const adminImportProductsCsvHandler = asyncHandler(async (req, res) => {
  const { rows, dryRun = false, confirmOverwrite = false } = req.body;
  const result = await importCatalogCsvRows(rows, { dryRun, confirmOverwrite }, req.user);
  if (!dryRun) {
    await recordAdminActivity({
      admin: req.user,
      action: 'catalog_csv_import',
      module: 'products',
      details: `Created ${result.createdCount}, updated ${result.updatedCount}, errors ${result.errors.length}`,
      ipAddress: getIp(req),
    });
  }
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        dryRun ? 'CSV preview validated' : 'CSV catalog import processed',
        result
      )
    );
});

export const adminListTaxonomyHandler = asyncHandler(async (_req, res) => {
  const data = await listAdminBrandsAndCategories();
  return res.status(200).json(new ApiResponse(200, 'Brands and categories retrieved', data));
});

export const adminCreateBrandHandler = asyncHandler(async (req, res) => {
  const brand = await saveAdminBrand(req.body, null);
  await recordAdminActivity({
    admin: req.user,
    action: 'brand_created',
    module: 'taxonomy',
    targetId: brand.slug,
    targetLabel: brand.name,
    ipAddress: getIp(req),
  });
  return res.status(201).json(new ApiResponse(201, 'Brand created', brand));
});

export const adminUpdateBrandHandler = asyncHandler(async (req, res) => {
  const brand = await saveAdminBrand(req.body, req.params.slug);
  await recordAdminActivity({
    admin: req.user,
    action: 'brand_updated',
    module: 'taxonomy',
    targetId: brand.slug,
    targetLabel: brand.name,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Brand updated', brand));
});

export const adminCreateCategoryHandler = asyncHandler(async (req, res) => {
  const cat = await saveAdminCategory(req.body, null);
  await recordAdminActivity({
    admin: req.user,
    action: 'category_created',
    module: 'taxonomy',
    targetId: cat.slug,
    targetLabel: cat.name,
    ipAddress: getIp(req),
  });
  return res.status(201).json(new ApiResponse(201, 'Category created', cat));
});

export const adminUpdateCategoryHandler = asyncHandler(async (req, res) => {
  const cat = await saveAdminCategory(req.body, req.params.slug);
  await recordAdminActivity({
    admin: req.user,
    action: 'category_updated',
    module: 'taxonomy',
    targetId: cat.slug,
    targetLabel: cat.name,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Category updated', cat));
});

export const adminInventorySummaryHandler = asyncHandler(async (_req, res) => {
  const summary = await getAdminInventorySummary();
  return res.status(200).json(new ApiResponse(200, 'Inventory summary retrieved', summary));
});

export const adminInventoryMovementsHandler = asyncHandler(async (req, res) => {
  const result = await listAdminStockMovements(req.query);
  return res
    .status(200)
    .json(new ApiResponse(200, 'Stock movements retrieved', result.items, result.meta));
});

export const adminAdjustInventoryHandler = asyncHandler(async (req, res) => {
  const result = await adjustAdminInventoryStock(req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: `stock_${req.body.adjustmentType}`,
    module: 'inventory',
    targetId: req.body.sku,
    targetLabel: `${req.body.productSlug} (${req.body.sku})`,
    details: `${result.movement.previousQuantity} -> ${result.movement.newQuantity} (${req.body.reason})`,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Stock adjustment recorded', result));
});

export const adminInventoryHandler = asyncHandler(async (req, res) => {
  const result = await listAdminInventoryPaginated(req.query);
  return res
    .status(200)
    .json(new ApiResponse(200, 'Inventory records retrieved', result.items, result.meta));
});

export const adminUpdateInventoryHandler = asyncHandler(async (req, res) => {
  const updated = await updateInventoryVariant(req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'inventory_updated',
    module: 'inventory',
    targetId: req.body.sku,
    targetLabel: `${req.body.productSlug} (${req.body.sku})`,
    details: JSON.stringify(req.body),
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Inventory and batch record updated', updated));
});

export const adminBatchesSummaryHandler = asyncHandler(async (_req, res) => {
  const summary = await getBatchSummaryAndReports();
  return res.status(200).json(new ApiResponse(200, 'Batch summary & reports retrieved', summary));
});

export const adminListBatchesHandler = asyncHandler(async (req, res) => {
  const result = await listAdminBatches(req.query);
  return res.status(200).json(new ApiResponse(200, 'Batches retrieved', result.items, result.meta));
});

export const adminBatchMovementsHandler = asyncHandler(async (req, res) => {
  const result = await listAdminBatchMovements(req.query);
  return res
    .status(200)
    .json(new ApiResponse(200, 'Batch movements retrieved', result.items, result.meta));
});

export const adminBatchDetailHandler = asyncHandler(async (req, res) => {
  const detail = await getAdminBatchDetail(req.params.batchId);
  return res.status(200).json(new ApiResponse(200, 'Batch details retrieved', detail));
});

export const adminCreateBatchHandler = asyncHandler(async (req, res) => {
  const batch = await createAdminBatch(req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'batch_created',
    module: 'batch_expiry',
    targetId: batch.batchNumber,
    targetLabel: `${batch.sku} (${batch.batchNumber})`,
    details: `Received ${batch.quantityReceived} units`,
    ipAddress: getIp(req),
  });
  return res.status(201).json(new ApiResponse(201, 'Batch recorded', batch));
});

export const adminUpdateBatchHandler = asyncHandler(async (req, res) => {
  const batch = await updateAdminBatch(req.params.batchId, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'batch_updated',
    module: 'batch_expiry',
    targetId: batch.batchNumber,
    targetLabel: `${batch.sku} (${batch.batchNumber})`,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Batch updated', batch));
});

export const adminBatchStatusHandler = asyncHandler(async (req, res) => {
  const batch = await setAdminBatchStatus(req.params.batchId, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: `batch_${req.body.status}`,
    module: 'batch_expiry',
    targetId: batch.batchNumber,
    targetLabel: `${batch.sku} (${batch.batchNumber})`,
    details: req.body.reason,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Batch status updated', batch));
});

export const adminListSuppliersHandler = asyncHandler(async (req, res) => {
  const result = await listAdminSuppliers(req.query);
  return res.status(200).json(new ApiResponse(200, 'Suppliers retrieved', result.items, result.meta));
});

export const adminSupplierDetailHandler = asyncHandler(async (req, res) => {
  const detail = await getAdminSupplierDetail(req.params.supplierId);
  return res.status(200).json(new ApiResponse(200, 'Supplier detail retrieved', detail));
});

export const adminCreateSupplierHandler = asyncHandler(async (req, res) => {
  const supplier = await saveAdminSupplier(req.body, null);
  await recordAdminActivity({
    admin: req.user,
    action: 'supplier_created',
    module: 'procurement',
    targetId: String(supplier._id),
    targetLabel: supplier.companyName,
    ipAddress: getIp(req),
  });
  return res.status(201).json(new ApiResponse(201, 'Supplier created', supplier));
});

export const adminUpdateSupplierHandler = asyncHandler(async (req, res) => {
  const supplier = await saveAdminSupplier(req.body, req.params.supplierId);
  await recordAdminActivity({
    admin: req.user,
    action: 'supplier_updated',
    module: 'procurement',
    targetId: String(supplier._id),
    targetLabel: supplier.companyName,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Supplier updated', supplier));
});

export const adminSupplierStatusHandler = asyncHandler(async (req, res) => {
  const supplier = await setAdminSupplierStatus(req.params.supplierId, req.body?.status);
  await recordAdminActivity({
    admin: req.user,
    action: `supplier_${supplier.status}`,
    module: 'procurement',
    targetId: String(supplier._id),
    targetLabel: supplier.companyName,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Supplier status updated', supplier));
});

export const adminPoReportsHandler = asyncHandler(async (_req, res) => {
  const data = await getProcurementSummaryAndReports();
  return res.status(200).json(new ApiResponse(200, 'Procurement reports retrieved', data));
});

export const adminListPurchaseOrdersHandler = asyncHandler(async (req, res) => {
  const result = await listAdminPurchaseOrders(req.query);
  return res.status(200).json(new ApiResponse(200, 'Purchase orders retrieved', result.items, result.meta));
});

export const adminPurchaseOrderDetailHandler = asyncHandler(async (req, res) => {
  const po = await getAdminPurchaseOrderDetail(req.params.poNumber);
  return res.status(200).json(new ApiResponse(200, 'Purchase order retrieved', po));
});

export const adminCreatePurchaseOrderHandler = asyncHandler(async (req, res) => {
  const po = await createAdminPurchaseOrder(req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'po_created',
    module: 'procurement',
    targetId: po.poNumber,
    targetLabel: `${po.poNumber} (${po.supplierSnapshot?.companyName})`,
    details: `Total INR ${po.totalValueInr}`,
    ipAddress: getIp(req),
  });
  return res.status(201).json(new ApiResponse(201, 'Purchase order created', po));
});

export const adminUpdatePurchaseOrderHandler = asyncHandler(async (req, res) => {
  const po = await updateAdminPurchaseOrder(req.params.poNumber, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'po_updated',
    module: 'procurement',
    targetId: po.poNumber,
    targetLabel: po.poNumber,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Purchase order updated', po));
});

export const adminTransitionPurchaseOrderHandler = asyncHandler(async (req, res) => {
  const po = await transitionAdminPurchaseOrder(req.params.poNumber, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: `po_${req.body.action}`,
    module: 'procurement',
    targetId: po.poNumber,
    targetLabel: `${po.poNumber} -> ${po.status}`,
    details: req.body.note || '',
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Purchase order status updated', po));
});

export const adminReceivePurchaseOrderHandler = asyncHandler(async (req, res) => {
  const po = await receivePurchaseOrderGoods(req.params.poNumber, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'po_goods_received',
    module: 'procurement',
    targetId: po.poNumber,
    targetLabel: `${po.poNumber} (${req.body.invoiceRef})`,
    details: `Status: ${po.status}`,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Goods received and inventory synced', po));
});

export const adminListCustomersHandler = asyncHandler(async (req, res) => {
  const data = await listAdminCustomersPaginated(req.query);
  return res.status(200).json(new ApiResponse(200, 'Customers retrieved', data));
});

export const adminCustomerInsightsHandler = asyncHandler(async (req, res) => {
  const data = await getCustomerInsightsAnalytics(req.query.days || '30');
  return res.status(200).json(new ApiResponse(200, 'Customer insights retrieved', data));
});

export const adminCustomerProfileHandler = asyncHandler(async (req, res) => {
  const includeInternalNotes = req.user?.role === 'admin';
  const profile = await getAdminCustomerProfile(req.params.customerId, { includeInternalNotes });
  return res.status(200).json(new ApiResponse(200, 'Customer profile retrieved', profile));
});

export const adminUpdateCustomerHandler = asyncHandler(async (req, res) => {
  const updated = await updateAdminCustomerProfile(req.params.customerId, req.body);
  await recordAdminActivity({
    admin: req.user,
    action: 'customer_profile_updated',
    module: 'customers',
    targetId: req.params.customerId,
    targetLabel: updated.email,
    details: `Updated name/phone for ${updated.name}`,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Customer profile updated', updated));
});

export const adminAddCustomerNoteHandler = asyncHandler(async (req, res) => {
  const notes = await addAdminCustomerNote(req.params.customerId, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'customer_internal_note_added',
    module: 'customers',
    targetId: req.params.customerId,
    details: req.body.note.slice(0, 120),
    ipAddress: getIp(req),
  });
  return res.status(201).json(new ApiResponse(201, 'Internal customer note added', notes));
});

export const adminBlockCustomerHandler = asyncHandler(async (req, res) => {
  const updated = await setCustomerBlockedState(req.params.customerId, req.body);
  await recordAdminActivity({
    admin: req.user,
    action: req.body.isBlocked ? 'customer_blocked' : 'customer_unblocked',
    module: 'customers',
    targetId: req.params.customerId,
    targetLabel: updated.email,
    details: req.body.blockedReason || '',
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Customer status updated', updated));
});

export const adminListSupportStaffHandler = asyncHandler(async (_req, res) => {
  const staff = await listSupportStaffMembers();
  return res.status(200).json(new ApiResponse(200, 'Support staff members retrieved', staff));
});

export const adminListSupportTicketsHandler = asyncHandler(async (req, res) => {
  const data = await listSupportTickets(req.query);
  return res.status(200).json(new ApiResponse(200, 'Support tickets retrieved', data));
});

export const adminSupportTicketDetailHandler = asyncHandler(async (req, res) => {
  const detail = await getSupportTicketDetail(req.params.ticketId);
  return res.status(200).json(new ApiResponse(200, 'Support ticket retrieved', detail));
});

export const adminCreateSupportTicketHandler = asyncHandler(async (req, res) => {
  const ticket = await createSupportTicket(req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'support_ticket_created',
    module: 'support',
    targetId: ticket.ticketId,
    targetLabel: `${ticket.ticketId} (${ticket.customerEmail})`,
    details: ticket.subject,
    ipAddress: getIp(req),
  });
  return res.status(201).json(new ApiResponse(201, 'Support ticket created', ticket));
});

export const adminUpdateSupportTicketHandler = asyncHandler(async (req, res) => {
  const ticket = await updateSupportTicket(req.params.ticketId, req.body);
  await recordAdminActivity({
    admin: req.user,
    action: 'support_ticket_updated',
    module: 'support',
    targetId: ticket.ticketId,
    targetLabel: ticket.ticketId,
    details: `Status: ${ticket.status}, Priority: ${ticket.priority}`,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Support ticket updated', ticket));
});

export const adminAddSupportTicketNoteHandler = asyncHandler(async (req, res) => {
  const ticket = await addSupportTicketInternalNote(req.params.ticketId, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: 'support_ticket_note_added',
    module: 'support',
    targetId: ticket.ticketId,
    targetLabel: ticket.ticketId,
    details: req.body.note.slice(0, 120),
    ipAddress: getIp(req),
  });
  return res.status(201).json(new ApiResponse(201, 'Internal ticket note added', ticket));
});

export const adminReplySupportTicketHandler = asyncHandler(async (req, res) => {
  const result = await replyToSupportTicket(req.params.ticketId, req.body, req.user);
  await recordAdminActivity({
    admin: req.user,
    action: result.emailSent ? 'support_ticket_email_sent' : 'support_ticket_reply_logged',
    module: 'support',
    targetId: result.ticket.ticketId,
    targetLabel: result.ticket.customerEmail,
    details: result.emailSent ? 'Email delivered via SMTP' : result.emailReason,
    ipAddress: getIp(req),
  });
  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        result.emailSent
          ? 'Support reply emailed and logged'
          : 'Support communication logged',
        result
      )
    );
});

export const adminListCouponsHandler = asyncHandler(async (_req, res) => {
  const items = await listAdminCoupons();
  return res.status(200).json(new ApiResponse(200, 'Coupons retrieved', items));
});

export const adminCreateCouponHandler = asyncHandler(async (req, res) => {
  const coupon = await saveAdminCoupon(req.body, null);
  await recordAdminActivity({
    admin: req.user,
    action: 'coupon_created',
    module: 'coupons',
    targetId: coupon._id,
    targetLabel: coupon.code,
    ipAddress: getIp(req),
  });
  return res.status(201).json(new ApiResponse(201, 'Coupon created', coupon));
});

export const adminUpdateCouponHandler = asyncHandler(async (req, res) => {
  const coupon = await saveAdminCoupon(req.body, req.params.couponId);
  await recordAdminActivity({
    admin: req.user,
    action: 'coupon_updated',
    module: 'coupons',
    targetId: coupon._id,
    targetLabel: coupon.code,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Coupon updated', coupon));
});

export const adminDeleteCouponHandler = asyncHandler(async (req, res) => {
  await deleteAdminCoupon(req.params.couponId);
  await recordAdminActivity({
    admin: req.user,
    action: 'coupon_deleted',
    module: 'coupons',
    targetId: req.params.couponId,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Coupon deleted', { deleted: true }));
});

export const adminListReviewsHandler = asyncHandler(async (_req, res) => {
  const items = await listAdminReviews();
  return res.status(200).json(new ApiResponse(200, 'Product reviews retrieved', items));
});

export const adminModerateReviewHandler = asyncHandler(async (req, res) => {
  const result = await moderateAdminReview(req.params.productSlug, req.params.reviewId, {
    status: req.body.status,
    remove: Boolean(req.body.delete),
  });
  await recordAdminActivity({
    admin: req.user,
    action: req.body.delete ? 'review_deleted' : `review_${req.body.status}`,
    module: 'reviews',
    targetId: req.params.reviewId,
    targetLabel: req.params.productSlug,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Review updated', result));
});

export const adminHomepageGetHandler = asyncHandler(async (_req, res) => {
  const [settings, products] = await Promise.all([
    getStoreSettingsData(),
    listAdminProducts({ status: 'active' }),
  ]);
  return res.status(200).json(
    new ApiResponse(200, 'Homepage configuration retrieved', {
      announcementMessages: settings.announcementMessages || [],
      homepageBanners: settings.homepageBanners || [],
      featuredSlugs: products.filter((p) => p.isFeatured).map((p) => p.slug),
      bestSellerSlugs: products.filter((p) => p.isBestSeller).map((p) => p.slug),
      newArrivalSlugs: products.filter((p) => p.isNewArrival).map((p) => p.slug),
    })
  );
});

export const adminHomepageUpdateHandler = asyncHandler(async (req, res) => {
  const updated = await updateHomepageManagerData(req.body);
  await recordAdminActivity({
    admin: req.user,
    action: 'homepage_updated',
    module: 'homepage',
    details: 'Updated homepage banners, announcement ticker, or product placements',
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Homepage settings updated', updated));
});

export const adminStockAlertsListHandler = asyncHandler(async (_req, res) => {
  const items = await listAdminStockAlerts();
  return res.status(200).json(new ApiResponse(200, 'Back-in-stock requests retrieved', items));
});

export const adminStockAlertUpdateHandler = asyncHandler(async (req, res) => {
  const updated = await updateAdminStockAlert(req.params.alertId, req.body);
  await recordAdminActivity({
    admin: req.user,
    action: `stock_alert_${req.body.status}`,
    module: 'stock_alerts',
    targetId: req.params.alertId,
    targetLabel: updated.sku,
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Back-in-stock request updated', updated));
});

export const adminReportsHandler = asyncHandler(async (_req, res) => {
  const data = await getAdminReportsData();
  return res.status(200).json(new ApiResponse(200, 'Store reports generated', data));
});

export const adminGetSettingsHandler = asyncHandler(async (_req, res) => {
  const settings = await getStoreSettingsData();
  return res.status(200).json(new ApiResponse(200, 'Store settings retrieved', settings));
});

export const adminUpdateSettingsHandler = asyncHandler(async (req, res) => {
  const settings = await updateStoreSettingsData(req.body);
  await recordAdminActivity({
    admin: req.user,
    action: 'store_settings_updated',
    module: 'settings',
    details: JSON.stringify(req.body),
    ipAddress: getIp(req),
  });
  return res.status(200).json(new ApiResponse(200, 'Store settings updated', settings));
});

export const adminActivityHandler = asyncHandler(async (req, res) => {
  const logs = await listAdminActivityLogs(req.query.limit);
  return res.status(200).json(new ApiResponse(200, 'Admin activity logs retrieved', logs));
});
