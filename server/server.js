require('dotenv').config();
const express = require('express'), cors = require('cors'), mongoose = require('mongoose');
const { Product, Vendor, Roll, Txn, Enquiry, nextRollId } = require('./models');
const app = express(); app.use(cors(), express.json());
const bad = (m, s = 400) => Object.assign(new Error(m), { status: s });
const h = fn => (req, res) => fn(req, res).catch(e => {
  const dup = e.code === 11000;
  res.status(e.status || (e.name === 'ValidationError' || e.name === 'CastError' ? 400 : dup ? 409 : 500))
    .json({ error: dup ? 'Duplicate value: that name or SKU already exists' : e.message });
});
const num = (v, n) => { const x = Number(v); if (!(x > 0)) throw bad(n + ' must be greater than 0'); return x; };
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const AVAIL = { status: 'available', remainingLength: { $gt: 0 } };

// ---- Products
app.get('/api/categories', h(async (_, res) => res.json((await Product.distinct('category')).sort())));
app.get('/api/products', h(async (req, res) => {
  const { q, category, active } = req.query, f = {};
  if (q) f.$or = [{ name: new RegExp(esc(q), 'i') }, { sku: new RegExp(esc(q), 'i') }];
  if (category) f.category = category;
  if (active === 'true') f.active = true;
  const [ps, st] = await Promise.all([Product.find(f).sort('name').lean(),
    Roll.aggregate([{ $match: AVAIL }, { $group: { _id: '$product', rolls: { $sum: 1 }, metres: { $sum: '$remainingLength' } } }])]);
  const m = Object.fromEntries(st.map(s => [String(s._id), s]));
  res.json(ps.map(p => { const s = m[String(p._id)] || {}; const metres = Math.round((s.metres || 0) * 100) / 100;
    return { ...p, rolls: s.rolls || 0, metres, low: p.active && metres < p.minStock }; }));
}));
app.post('/api/products', h(async (req, res) => res.status(201).json(await Product.create(req.body))));
app.put('/api/products/:id', h(async (req, res) => {
  const p = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!p) throw bad('Product not found', 404); res.json(p);
}));
app.patch('/api/products/:id/active', h(async (req, res) => {
  const p = await Product.findByIdAndUpdate(req.params.id, { active: !!req.body.active }, { new: true });
  if (!p) throw bad('Product not found', 404); res.json(p);
}));
app.get('/api/products/:id/rolls', h(async (req, res) =>
  res.json(await Roll.find({ product: req.params.id, ...AVAIL }).populate('vendor', 'name').sort('rollId'))));

// ---- Vendors
app.get('/api/vendors', h(async (_, res) => res.json(await Vendor.find().sort('name'))));
app.post('/api/vendors', h(async (req, res) => res.status(201).json(await Vendor.create(req.body))));
app.put('/api/vendors/:id', h(async (req, res) => {
  const v = await Vendor.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!v) throw bad('Vendor not found', 404); res.json(v);
}));
app.get('/api/vendors/:id/purchases', h(async (req, res) =>
  res.json(await Txn.find({ vendor: req.params.id, type: 'receipt' }).populate('product', 'name sku').sort('-createdAt').limit(300))));

// ---- Stock movements
app.post('/api/stock/receive', h(async (req, res) => {
  const { product, vendor, rolls, lengthPerRoll, unitCost, invoice, date } = req.body;
  const n = Math.floor(num(rolls, 'Number of rolls')), len = num(lengthPerRoll, 'Length per roll');
  if (n > 500) throw bad('Receive at most 500 rolls at a time');
  const cost = Number(unitCost) >= 0 ? Number(unitCost) : 0;
  if (!(await Product.findOne({ _id: product, active: true }))) throw bad('Select an active product');
  if (!(await Vendor.findById(vendor))) throw bad('Select a vendor');
  const docs = [];
  for (let i = 0; i < n; i++) docs.push({ rollId: await nextRollId(), product, vendor, initialLength: len, remainingLength: len, unitCost: cost, invoice, purchasedAt: date || new Date() });
  const created = await Roll.insertMany(docs);
  await Txn.insertMany(created.map(r => ({ type: 'receipt', product, vendor, roll: r._id, rollId: r.rollId, length: len, before: 0, after: len, ref: invoice })));
  res.status(201).json({ created: created.map(r => r.rollId) });
}));
app.post('/api/stock/cut', h(async (req, res) => {
  const { roll, length, note, ref } = req.body, len = num(length, 'Cut length');
  const cur = await Roll.findById(roll); if (!cur) throw bad('Select a roll', 404);
  if (cur.status !== 'available') throw bad(`${cur.rollId} is ${cur.status} and cannot be cut`);
  // atomic guard: the update only matches if enough tape is still on the roll
  const r = await Roll.findOneAndUpdate({ _id: roll, status: 'available', remainingLength: { $gte: len } }, { $inc: { remainingLength: -len } }, { new: true });
  if (!r) throw bad(`Cannot cut ${len} m. ${cur.rollId} has only ${cur.remainingLength} m left`);
  r.remainingLength = Math.round(r.remainingLength * 1000) / 1000;
  if (r.remainingLength <= 0.0005) { r.remainingLength = 0; r.status = 'empty'; }
  await r.save();
  await Txn.create({ type: 'cut', product: r.product, roll: r._id, rollId: r.rollId, length: len, before: r.remainingLength + len, after: r.remainingLength, note, ref });
  res.json(r);
}));
app.post('/api/stock/damage', h(async (req, res) => {
  const r = await Roll.findById(req.body.roll); if (!r) throw bad('Roll not found', 404);
  if (r.status === 'damaged') throw bad('Roll is already marked damaged');
  const before = r.remainingLength; r.status = 'damaged'; await r.save();
  await Txn.create({ type: 'damage', product: r.product, roll: r._id, rollId: r.rollId, length: before, before, after: 0, note: req.body.note || 'Marked damaged' });
  res.json(r);
}));
app.post('/api/stock/adjust', h(async (req, res) => {
  const r = await Roll.findById(req.body.roll); if (!r) throw bad('Roll not found', 404);
  const to = Number(req.body.newLength); if (!(to >= 0) || to > r.initialLength) throw bad(`New length must be between 0 and ${r.initialLength} m`);
  const before = r.remainingLength; r.remainingLength = to; r.status = to === 0 ? 'empty' : 'available'; await r.save();
  await Txn.create({ type: 'adjustment', product: r.product, roll: r._id, rollId: r.rollId, length: to - before, before, after: to, note: req.body.note });
  res.json(r);
}));
app.get('/api/transactions', h(async (req, res) => {
  const { type, q } = req.query, f = {};
  if (type) f.type = type;
  if (q) { const ps = await Product.find({ $or: [{ name: new RegExp(esc(q), 'i') }, { sku: new RegExp(esc(q), 'i') }] }).select('_id');
    f.$or = [{ rollId: new RegExp(esc(q), 'i') }, { product: { $in: ps.map(p => p._id) } }]; }
  res.json(await Txn.find(f).populate('product', 'name sku').populate('vendor', 'name').sort('-createdAt').limit(Number(req.query.limit) || 200));
}));

// ---- Dashboard + enquiries
app.delete('/api/transactions/:id', h(async (req, res) => {
  const t = await Txn.findByIdAndDelete(req.params.id);
  if (!t) throw bad('Record not found', 404);
  res.json({ ok: true });
}));
app.get('/api/dashboard', h(async (_, res) => {
  const [products, active, [t], low, recent] = await Promise.all([
    Product.countDocuments(), Product.countDocuments({ active: true }),
    Roll.aggregate([{ $match: AVAIL }, { $group: { _id: null, rolls: { $sum: 1 }, metres: { $sum: '$remainingLength' },
      value: { $sum: { $multiply: [{ $divide: ['$remainingLength', '$initialLength'] }, '$unitCost'] } } } }]),
    (async () => { const ps = await Product.find({ active: true }).lean();
      const st = await Roll.aggregate([{ $match: AVAIL }, { $group: { _id: '$product', rolls: { $sum: 1 }, metres: { $sum: '$remainingLength' } } }]);
      const m = Object.fromEntries(st.map(s => [String(s._id), s]));
      return ps.map(p => ({ ...p, rolls: m[String(p._id)]?.rolls || 0, metres: m[String(p._id)]?.metres || 0 })).filter(p => p.metres < p.minStock).sort((a, b) => a.metres - b.metres); })(),
    Txn.find().populate('product', 'name sku').sort('-createdAt').limit(8)]);
  res.json({ products, active, rolls: t?.rolls || 0, metres: t?.metres || 0, value: t?.value || 0, low, recent });
}));
app.post('/api/enquiries', h(async (req, res) => {
  const { name, email, message } = req.body;
  if (!name || !/^\S+@\S+\.\S+$/.test(email || '') || !message) throw bad('Enter your name, a valid email and a message');
  await Enquiry.create(req.body); res.status(201).json({ ok: true });
}));

mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/motobond')
  .then(() => app.listen(process.env.PORT || 5000, () => console.log('Motobond API on :' + (process.env.PORT || 5000))))
  .catch(e => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
