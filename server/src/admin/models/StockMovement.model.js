import mongoose from 'mongoose';

const stockMovementSchema = new mongoose.Schema(
  {
    productSlug: { type: String, required: true, trim: true, index: true },
    productName: { type: String, required: true, trim: true },
    brandName: { type: String, trim: true, default: '' },
    sku: { type: String, required: true, trim: true, uppercase: true, index: true },
    batchId: { type: String, trim: true, default: '' },
    batchNumber: { type: String, trim: true, default: '', index: true },
    adjustmentType: {
      type: String,
      enum: [
        'add',
        'remove',
        'adjust',
        'damaged',
        'returned',
        'batch_received',
        'batch_blocked',
        'batch_recalled',
        'batch_unblocked',
        'batch_adjusted',
        'order_deduction',
        'order_cancellation_restore',
        'order_return_restore',
      ],
      required: true,
      index: true,
    },
    previousQuantity: { type: Number, required: true, min: 0 },
    changedQuantity: { type: Number, required: true },
    newQuantity: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    notes: { type: String, trim: true, default: '', maxlength: 500 },
    referenceId: { type: String, trim: true, default: '', index: true },
    actor: {
      id: { type: String, trim: true, default: '' },
      name: { type: String, trim: true, default: 'System' },
      email: { type: String, trim: true, default: '' },
      role: { type: String, trim: true, default: 'system' },
    },
  },
  { timestamps: true }
);

stockMovementSchema.index({ createdAt: -1 });

export const StockMovement = mongoose.model('StockMovement', stockMovementSchema);
