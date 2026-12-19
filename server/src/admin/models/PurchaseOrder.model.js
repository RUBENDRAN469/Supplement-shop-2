import mongoose from 'mongoose';

const poItemSchema = new mongoose.Schema(
  {
    productSlug: { type: String, required: true, trim: true, lowercase: true },
    productName: { type: String, required: true, trim: true },
    brandName: { type: String, trim: true, default: '' },
    sku: { type: String, required: true, trim: true, uppercase: true },
    flavour: { type: String, trim: true, default: '' },
    sizeLabel: { type: String, trim: true, default: '' },
    orderedQuantity: { type: Number, required: true, min: 1 },
    receivedQuantity: { type: Number, default: 0, min: 0 },
    unitCostInr: { type: Number, required: true, min: 0 },
    lineTotalInr: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const receiptItemSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, trim: true, uppercase: true },
    productSlug: { type: String, required: true, trim: true },
    quantityReceived: { type: Number, required: true, min: 1 },
    batchNumber: { type: String, trim: true, uppercase: true, default: '' },
    mfgDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null },
    batchId: { type: String, trim: true, default: '' },
    flaggedForReview: { type: Boolean, default: false },
    flagReason: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const poReceiptSchema = new mongoose.Schema(
  {
    receiptKey: { type: String, required: true, trim: true },
    invoiceRef: { type: String, required: true, trim: true },
    receivedAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true, default: '' },
    missingBatchFlag: { type: Boolean, default: false },
    items: [receiptItemSchema],
    receivedBy: {
      id: { type: String, trim: true, default: '' },
      name: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' },
      role: { type: String, trim: true, default: '' },
    },
  },
  { _id: false }
);

const purchaseOrderSchema = new mongoose.Schema(
  {
    poNumber: { type: String, required: true, unique: true, trim: true, uppercase: true, index: true },
    supplierId: { type: String, required: true, trim: true, index: true },
    supplierSnapshot: {
      name: { type: String, trim: true, default: '' },
      companyName: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      gstin: { type: String, trim: true, default: '' },
    },
    orderDate: { type: Date, default: Date.now, index: true },
    expectedDeliveryDate: { type: Date, default: null },
    actualDeliveryDate: { type: Date, default: null },
    items: {
      type: [poItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Purchase order must include at least one item.',
      },
    },
    subtotalInr: { type: Number, required: true, min: 0 },
    taxAmountInr: { type: Number, default: 0, min: 0 },
    additionalChargesInr: { type: Number, default: 0, min: 0 },
    totalValueInr: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: [
        'draft',
        'pending_approval',
        'approved',
        'sent_to_supplier',
        'partially_received',
        'received',
        'cancelled',
      ],
      default: 'draft',
      index: true,
    },
    statusHistory: [
      {
        status: { type: String, required: true, trim: true },
        timestamp: { type: Date, default: Date.now },
        note: { type: String, trim: true, default: '' },
        actor: {
          id: { type: String, trim: true, default: '' },
          name: { type: String, trim: true, default: '' },
          email: { type: String, trim: true, default: '' },
          role: { type: String, trim: true, default: '' },
        },
      },
    ],
    receipts: [poReceiptSchema],
  },
  { timestamps: true }
);

export const PurchaseOrder = mongoose.model('PurchaseOrder', purchaseOrderSchema);
