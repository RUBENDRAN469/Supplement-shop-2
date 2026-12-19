import mongoose from 'mongoose';

const adminActivityLogSchema = new mongoose.Schema(
  {
    adminUserId: {
      type: String,
      required: true,
      index: true,
    },
    adminEmail: {
      type: String,
      required: true,
      trim: true,
    },
    adminName: {
      type: String,
      required: true,
      trim: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    module: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    targetId: {
      type: String,
      trim: true,
      default: '',
    },
    targetLabel: {
      type: String,
      trim: true,
      default: '',
    },
    details: {
      type: String,
      trim: true,
      default: '',
    },
    ipAddress: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

adminActivityLogSchema.index({ createdAt: -1 });

export const AdminActivityLog = mongoose.model('AdminActivityLog', adminActivityLogSchema);
