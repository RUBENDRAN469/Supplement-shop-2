import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productSlug: { type: String, required: true, trim: true },
    productName: { type: String, required: true, trim: true },
    brandName: { type: String, trim: true, default: '' },
    sku: { type: String, required: true, trim: true, uppercase: true },
    flavour: { type: String, required: true, trim: true },
    sizeLabel: { type: String, required: true, trim: true },
    imageUrl: { type: String, trim: true, default: '' },
    unitPriceInr: { type: Number, required: true, min: 0 },
    unitMrpInr: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 99 },
    lineSubtotalInr: { type: Number, required: true, min: 0 },
    batchAllocations: [
      {
        batchId: { type: String, trim: true, default: '' },
        batchNumber: { type: String, trim: true, default: '' },
        expiryDate: { type: Date },
        quantity: { type: Number, min: 1 },
      },
    ],
  },
  { _id: false }
);

const deliveryAddressSnapshotSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, default: 'Home' },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    street: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true, default: '' },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
    country: { type: String, trim: true, default: 'India' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
    },
    deliveryAddress: {
      type: deliveryAddressSnapshotSchema,
      required: true,
    },
    billingAddress: {
      type: deliveryAddressSnapshotSchema,
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Order must contain at least one item.',
      },
    },
    pricing: {
      subtotalInr: { type: Number, required: true, min: 0 },
      mrpTotalInr: { type: Number, required: true, min: 0 },
      discountTotalInr: { type: Number, required: true, min: 0 },
      couponCode: { type: String, trim: true, uppercase: true, default: '' },
      couponDiscountInr: { type: Number, default: 0, min: 0 },
      shippingChargeInr: { type: Number, default: 0, min: 0 },
      shippingConfigured: { type: Boolean, default: false },
      taxAmountInr: { type: Number, default: 0, min: 0 },
      taxConfigured: { type: Boolean, default: false },
      totalAmountInr: { type: Number, required: true, min: 0 },
      currency: { type: String, default: 'INR' },
    },
    paymentMethod: {
      type: String,
      enum: ['razorpay'],
      default: 'razorpay',
    },
    gatewayMode: {
      type: String,
      enum: ['test'],
      default: 'test',
    },
    gatewayConfigured: {
      type: Boolean,
      default: false,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
      index: true,
    },
    orderStatus: {
      type: String,
      enum: [
        'pending_payment',
        'confirmed',
        'processing',
        'packed',
        'shipped',
        'out_for_delivery',
        'delivered',
        'cancelled',
        'return_requested',
        'return_approved',
        'return_rejected',
        'returned',
      ],
      default: 'pending_payment',
      index: true,
    },
    razorpayOrderId: {
      type: String,
      sparse: true,
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      sparse: true,
    },
    failureReason: {
      type: String,
      trim: true,
      default: '',
    },
    trackingInfo: {
      carrier: { type: String, trim: true, default: '' },
      trackingNumber: { type: String, trim: true, default: '' },
      trackingUrl: { type: String, trim: true, default: '' },
      shippingNote: { type: String, trim: true, default: '' },
      shippedAt: { type: Date },
    },
    statusHistory: [
      {
        status: { type: String, required: true, trim: true },
        timestamp: { type: Date, default: Date.now },
        note: { type: String, trim: true, default: '' },
        reason: { type: String, trim: true, default: '' },
        actor: {
          type: String,
          enum: ['system', 'customer', 'gateway', 'admin'],
          default: 'system',
        },
        adminActor: {
          id: { type: String, trim: true, default: '' },
          name: { type: String, trim: true, default: '' },
          email: { type: String, trim: true, default: '' },
          role: { type: String, trim: true, default: '' },
        },
      },
    ],
    cancellationInfo: {
      requestedAt: { type: Date },
      cancelledAt: { type: Date },
      requestStatus: {
        type: String,
        enum: ['none', 'requested', 'approved', 'rejected', 'not_applicable'],
        default: 'none',
      },
      reason: { type: String, trim: true, default: '' },
      decisionNote: { type: String, trim: true, default: '' },
      decidedAt: { type: Date },
      decidedBy: { type: String, trim: true, default: '' },
      refundStatus: {
        type: String,
        enum: ['not_applicable', 'pending_gateway_review', 'initiated', 'refunded', 'failed'],
        default: 'not_applicable',
      },
      refundId: { type: String, trim: true, default: '' },
      refundAmountInr: { type: Number, default: 0, min: 0 },
      refundInitiatedAt: { type: Date },
      refundCompletedAt: { type: Date },
      refundHistory: [
        {
          refundId: { type: String, trim: true, default: '' },
          amountInr: { type: Number, min: 0, default: 0 },
          status: { type: String, trim: true, default: '' },
          gatewayMode: { type: String, trim: true, default: 'test' },
          note: { type: String, trim: true, default: '' },
          timestamp: { type: Date, default: Date.now },
          actor: { type: String, trim: true, default: '' },
        },
      ],
    },
    returnInfo: {
      requestedAt: { type: Date },
      reason: { type: String, trim: true, default: '' },
      status: {
        type: String,
        enum: ['none', 'requested', 'approved', 'rejected', 'completed'],
        default: 'none',
      },
      decisionNote: { type: String, trim: true, default: '' },
      decidedAt: { type: Date },
      decidedBy: { type: String, trim: true, default: '' },
    },
    deliveredAt: {
      type: Date,
    },
    paidAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

orderSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);
orderSchema.index({ user: 1, createdAt: -1 });

export const Order = mongoose.model('Order', orderSchema);
