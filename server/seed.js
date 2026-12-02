require('dotenv').config();
const mongoose = require('mongoose');
const { Product, Vendor, Roll, Txn, Counter, nextRollId } = require('./models');
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const cats = [['Double-Sided Foam', 'DSF'], ['VHB Acrylic', 'VHB'], ['Masking', 'MSK'], ['Polyester', 'PET'], ['Aluminium Foil', 'ALF'],
  ['PVC Electrical', 'PVC'], ['Cloth', 'CLT'], ['Transfer', 'TRF'], ['Reflective', 'REF'], ['Protective Film', 'PRO']];
const variants = ['Standard', 'High-Tack', 'Heat-Resistant', 'Premium'], widths = [12, 19, 25, 38, 50];
const brands = ['3M', 'Tesa', 'Nitto', 'Scapa', 'Avery Dennison', 'Intertape'];
const vendorData = [['Precision Adhesives Pvt Ltd', 'Rajesh Kumar', 'Chennai'], ['Southern Tapes & Films', 'Anitha Rao', 'Bengaluru'], ['Auto Bond Traders', 'Mohammed Irfan', 'Pune'],
  ['Sigma Polymers', 'Vikram Shah', 'Ahmedabad'], ['Coromandel Industrial Supplies', 'S. Priya', 'Hosur'], ['Western Tape Distributors', 'Neha Joshi', 'Mumbai'],
  ['Eastern Adhesive Co.', 'Arun Das', 'Kolkata'], ['National Film & Foil', 'Karthik N', 'Coimbatore']];
(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/motobond');
  await Promise.all([Product, Vendor, Roll, Txn, Counter].map(M => M.deleteMany({})));
  const vendors = await Vendor.insertMany(vendorData.map(([name, contactPerson, c], i) => ({ name, contactPerson, phone: `+91 98${ri(10000000, 99999999)}`, email: `sales${i + 1}@vendor-demo.example`, address: c + ', India' })));
  const products = []; let n = 1;
  for (const [cat, code] of cats) for (const w of widths) for (let v = 0; v < variants.length; v++) {
    const pp = ri(400, 3200), len = [33, 50, 66, 100][v % 4];
    products.push({ name: `${cat} Tape ${w}mm ${variants[v]}`, sku: `MB-${code}-${String(n++).padStart(3, '0')}`, category: cat, width: w, thickness: +(0.08 + v * 0.06 + rnd() * 0.05).toFixed(2),
      brand: brands[ri(0, 5)], standardLength: len, purchasePrice: pp, sellingPrice: Math.round(pp * 1.3), minStock: len * ri(1, 3) });
  }
  const ps = await Product.insertMany(products);
  const days = d => new Date(Date.now() - d * 864e5);
  for (const p of ps) {
    const k = rnd() < 0.12 ? 0 : ri(1, 5), vs = [vendors[ri(0, 7)], vendors[ri(0, 7)]];
    for (let i = 0; i < k; i++) {
      const v = vs[i % 2], when = days(ri(10, 70)), id = await nextRollId();
      const r = await Roll.create({ rollId: id, product: p._id, vendor: v._id, initialLength: p.standardLength, remainingLength: p.standardLength, unitCost: p.purchasePrice, invoice: `INV-${ri(1000, 9999)}`, purchasedAt: when });
      await Txn.create({ type: 'receipt', product: p._id, vendor: v._id, roll: r._id, rollId: id, length: p.standardLength, before: 0, after: p.standardLength, ref: r.invoice, createdAt: when });
      if (rnd() < 0.5) { const cut = Math.round(p.standardLength * (0.1 + rnd() * 0.7) * 10) / 10;
        r.remainingLength = +(r.initialLength - cut).toFixed(1); await r.save();
        await Txn.create({ type: 'cut', product: p._id, roll: r._id, rollId: id, length: cut, before: r.initialLength, after: r.remainingLength, note: 'Door-edge branding job', createdAt: days(ri(0, 9)) }); }
    }
  }
  console.log(`Seeded ${ps.length} products, ${vendors.length} vendors, ${await Roll.countDocuments()} rolls.`); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
