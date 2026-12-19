import mongoose from 'mongoose';

const stockAlertRequestSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      trim: true,
      default: '',
    },
    productSlug: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    sku: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    flavour: {
      type: String,
      trim: true,
      default: '',
    },
    sizeLabel: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['pending', 'notified', 'resolved'],
      default: 'pending',
      index: true,
    },
    notifiedAt: {
      type: Date,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

stockAlertRequestSchema.index({ email: 1, sku: 1 }, { unique: true });

export const StockAlertRequest = mongoose.model('StockAlertRequest', stockAlertRequestSchema);
