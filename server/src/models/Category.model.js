import mongoose from 'mongoose';

const categoryImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    alt: { type: String, required: true, trim: true },
    isPlaceholder: { type: Boolean, default: false },
    sourceType: {
      type: String,
      enum: ['official_brand', 'authorized_distributor', 'placeholder'],
      default: 'authorized_distributor',
    },
  },
  { _id: false }
);

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    displayOrder: {
      type: Number,
      default: 0,
      index: true,
    },
    image: {
      type: categoryImageSchema,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

export const Category = mongoose.model('Category', categorySchema);
