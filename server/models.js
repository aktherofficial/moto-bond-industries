const m = require('mongoose'), S = m.Schema, O = S.Types.ObjectId;
const Product = m.model('Product', new S({
  name: { type: String, required: [true, 'Product name is required'], trim: true },
  sku: { type: String, required: [true, 'SKU is required'], unique: true, uppercase: true, trim: true },
  category: { type: String, required: [true, 'Category is required'] },
  width: { type: Number, min: 0 }, thickness: { type: Number, min: 0 }, brand: String,
  standardLength: { type: Number, required: [true, 'Standard roll length is required'], min: 1 },
  purchasePrice: { type: Number, min: 0, default: 0 }, sellingPrice: { type: Number, min: 0, default: 0 },
  minStock: { type: Number, min: 0, default: 0 }, active: { type: Boolean, default: true }
}, { timestamps: true }));
const Vendor = m.model('Vendor', new S({
  name: { type: String, required: [true, 'Vendor name is required'], trim: true, unique: true },
  contactPerson: String, phone: String, email: String, address: String
}, { timestamps: true }));
const Roll = m.model('Roll', new S({
  rollId: { type: String, unique: true, required: true },
  product: { type: O, ref: 'Product', required: true, index: true },
  vendor: { type: O, ref: 'Vendor' },
  initialLength: { type: Number, required: true, min: 0 },
  remainingLength: { type: Number, required: true, min: 0 },
  unitCost: { type: Number, default: 0 }, // cost of the whole roll
  status: { type: String, enum: ['available', 'empty', 'damaged'], default: 'available', index: true },
  invoice: String, purchasedAt: { type: Date, default: Date.now }
}));
const Txn = m.model('Txn', new S({
  type: { type: String, enum: ['receipt', 'cut', 'adjustment', 'damage'], required: true, index: true },
  product: { type: O, ref: 'Product', index: true }, vendor: { type: O, ref: 'Vendor' },
  roll: { type: O, ref: 'Roll' }, rollId: String,
  length: Number, before: Number, after: Number, note: String, ref: String,
  createdAt: { type: Date, default: Date.now, index: true }
}));
const Enquiry = m.model('Enquiry', new S({ name: String, email: String, company: String, message: String }, { timestamps: true }));
const Counter = m.model('Counter', new S({ _id: String, n: { type: Number, default: 0 } }));
const nextRollId = async () => 'R-' + String((await Counter.findOneAndUpdate({ _id: 'roll' }, { $inc: { n: 1 } }, { new: true, upsert: true })).n).padStart(6, '0');
module.exports = { Product, Vendor, Roll, Txn, Enquiry, Counter, nextRollId };
