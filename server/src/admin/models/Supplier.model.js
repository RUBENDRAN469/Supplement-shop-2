import mongoose from 'mongoose';

const supplierDocumentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const supplierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    companyName: { type: String, required: true, trim: true, maxlength: 180, index: true },
    contactPerson: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    address: {
      street: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
    },
    gstin: { type: String, trim: true, uppercase: true, default: '' },
    supplierType: {
      type: String,
      enum: ['manufacturer', 'authorized_distributor', 'importer', 'wholesaler'],
      default: 'authorized_distributor',
    },
    suppliedBrands: [{ type: String, trim: true }],
    suppliedProducts: [{ type: String, trim: true }],
    paymentTerms: {
      type: String,
      enum: ['Advance', 'Net 15', 'Net 30', 'Net 45', 'Net 60', 'COD'],
      default: 'Net 30',
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      index: true,
    },
    notes: { type: String, trim: true, default: '', maxlength: 1000 },
    documents: [supplierDocumentSchema],
  },
  { timestamps: true }
);

export const Supplier = mongoose.model('Supplier', supplierSchema);
