import { useEffect, useState, useCallback } from 'react';
import { api } from '../api';
const fmt = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const inr = n => '₹' + fmt(n);
const dt = d => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
function useLoad(path) {
  const [d, setD] = useState(null), [err, setErr] = useState('');
  const load = useCallback(() => api.get(path).then(x => { setD(x); setErr(''); }).catch(e => setErr(e.message)), [path]);
  useEffect(() => { load(); }, [load]);
  return [d, load, err];
}
const Note = ({ m }) => m ? <p className={'note ' + m.t} role="status">{m.x}</p> : null;
const Head = ({ t, sub }) => <header className="ph"><h1>{t}</h1>{sub && <p>{sub}</p>}</header>;
const Table = ({ head, children, empty }) => <div className="tw"><table><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead>
  <tbody>{children}</tbody></table>{empty && <p className="empty">{empty}</p>}</div>;

function Rolls({ id, admin, onChange }) {
  const [rolls, load] = useLoad(`/products/${id}/rolls`); const [m, setM] = useState();
  const damage = async r => { if (!confirm(`Mark ${r.rollId} as damaged? It will leave available inventory.`)) return;
    try { await api.post('/stock/damage', { roll: r._id }); load(); onChange?.(); } catch (e) { setM({ t: 'err', x: e.message }); } };
  if (!rolls) return <p className="empty">Loading rolls…</p>;
  return <div className="rolls"><Note m={m} />{!rolls.length && <p className="empty">No rolls in stock. Add stock to receive rolls.</p>}
    {rolls.map(r => { const pct = Math.round(r.remainingLength / r.initialLength * 100);
      return <div className="roll" key={r._id}><b>{r.rollId}</b><span>{fmt(r.remainingLength)} m of {fmt(r.initialLength)} m</span>
        <div className="bar"><b style={{ width: pct + '%' }} /></div><small>{r.vendor?.name || '—'}</small>
        {admin && <button className="btn sm danger" onClick={() => damage(r)}>Mark damaged</button>}</div>; })}</div>;
}

export function Inventory({ admin }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [open, setOpen] = useState(null);
  const [cats] = useLoad('/categories');
  const [d, load, err] = useLoad(`/products?active=true&q=${encodeURIComponent(q)}&category=${encodeURIComponent(cat)}`);
  return <><Head t="Inventory" sub="Search by product name or SKU. Open a product to see each roll's remaining length." />
    <div className="bar-row"><input type="search" placeholder="Search name or SKU" value={q} onChange={e => setQ(e.target.value)} aria-label="Search products" />
      <select value={cat} onChange={e => setCat(e.target.value)} aria-label="Filter by category"><option value="">All categories</option>{cats?.map(c => <option key={c}>{c}</option>)}</select></div>
    <Note m={err && { t: 'err', x: err }} />
    <Table head={['Product', 'SKU', 'Category', 'Rolls', 'Total length (m)', '']} empty={d && !d.length && 'No products match your search.'}>
      {d?.map(p => <><tr key={p._id}><td>{p.name}{p.low && <span className="badge">Low stock</span>}</td><td>{p.sku}</td><td>{p.category}</td><td>{p.rolls}</td><td>{fmt(p.metres)}</td>
        <td><button className="btn sm ghost" onClick={() => setOpen(open === p._id ? null : p._id)}>{open === p._id ? 'Hide rolls' : 'View rolls'}</button></td></tr>
        {open === p._id && <tr key={p._id + 'r'}><td colSpan="6"><Rolls id={p._id} admin={admin} onChange={load} /></td></tr>}</>)}
    </Table></>;
}

export function AddStock() {
  const [ps] = useLoad('/products?active=true'), [vs] = useLoad('/vendors');
  const blank = { product: '', vendor: '', rolls: '', lengthPerRoll: '', unitCost: '', invoice: '', date: new Date().toISOString().slice(0, 10) };
  const [f, setF] = useState(blank), [m, setM] = useState();
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const pick = e => { const p = ps.find(x => x._id === e.target.value); setF({ ...f, product: e.target.value, lengthPerRoll: p?.standardLength || '', unitCost: p?.purchasePrice || '' }); };
  const submit = async e => { e.preventDefault();
    try { const r = await api.post('/stock/receive', f); setM({ t: 'ok', x: `Received ${r.created.length} roll(s): ${r.created[0]}${r.created.length > 1 ? ' to ' + r.created.at(-1) : ''}. Inventory updated.` }); setF(blank); }
    catch (x) { setM({ t: 'err', x: x.message }); } };
  return <><Head t="Add new stock" sub="Each roll received gets its own roll ID." />
    <form className="form" onSubmit={submit}>
      <label>Product<select required value={f.product} onChange={pick}><option value="">Select a product</option>{ps?.map(p => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}</select></label>
      <label>Vendor<select required value={f.vendor} onChange={set('vendor')}><option value="">Select a vendor</option>{vs?.map(v => <option key={v._id} value={v._id}>{v.name}</option>)}</select></label>
      <label>Rolls received<input required type="number" min="1" step="1" value={f.rolls} onChange={set('rolls')} /></label>
      <label>Length per roll (m)<input required type="number" min="0.1" step="any" value={f.lengthPerRoll} onChange={set('lengthPerRoll')} /></label>
      <label>Cost per roll (₹)<input type="number" min="0" step="any" value={f.unitCost} onChange={set('unitCost')} /></label>
      <label>Invoice / PO number<input value={f.invoice} onChange={set('invoice')} /></label>
      <label>Purchase date<input type="date" value={f.date} onChange={set('date')} /></label>
      <button className="btn tape">Add to inventory</button><Note m={m} /></form></>;
}

export function Cut() {
  const [ps, loadPs] = useLoad('/products?active=true'), [pid, setPid] = useState(''), [rolls, setRolls] = useState([]);
  const [rid, setRid] = useState(''), [len, setLen] = useState(''), [note, setNote] = useState(''), [m, setM] = useState();
  const loadRolls = useCallback(() => pid ? api.get(`/products/${pid}/rolls`).then(setRolls) : setRolls([]), [pid]);
  useEffect(() => { setRid(''); loadRolls(); }, [loadRolls]);
  const roll = rolls.find(r => r._id === rid), left = roll ? Math.round((roll.remainingLength - Number(len || 0)) * 1000) / 1000 : null;
  const submit = async e => { e.preventDefault();
    try { const r = await api.post('/stock/cut', { roll: rid, length: len, note });
      setM({ t: 'ok', x: `Cut ${len} m from ${r.rollId}. ${fmt(r.remainingLength)} m remain on the roll.` }); setLen(''); setNote(''); await loadRolls(); loadPs(); if (r.status === 'empty') setRid(''); }
    catch (x) { setM({ t: 'err', x: x.message }); } };
  return <><Head t="Cut tape" sub="Pick a product and a roll, then enter the length you need. The rest stays on the shelf." />
    <form className="form" onSubmit={submit}>
      <label>Product<select required value={pid} onChange={e => setPid(e.target.value)}><option value="">Select a product</option>{ps?.filter(p => p.rolls > 0).map(p => <option key={p._id} value={p._id}>{p.name} ({p.sku}), {fmt(p.metres)} m</option>)}</select></label>
      <label>Roll<select required value={rid} onChange={e => setRid(e.target.value)} disabled={!pid}><option value="">Select a roll</option>{rolls.map(r => <option key={r._id} value={r._id}>{r.rollId}: {fmt(r.remainingLength)} m left</option>)}</select></label>
      <label>Length to cut (m)<input required type="number" min="0.01" step="any" max={roll?.remainingLength} value={len} onChange={e => setLen(e.target.value)} /></label>
      <label>Job / note<input value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Door-edge branding, Line 3" /></label>
      {roll && len && <p className={'calc' + (left < 0 ? ' err' : '')}>{fmt(roll.remainingLength)} m − {fmt(len)} m = <b>{left < 0 ? 'not enough tape' : fmt(left) + ' m remaining'}</b></p>}
      <button className="btn tape" disabled={!roll || left < 0 || !(len > 0)}>Record cut</button><Note m={m} /></form></>;
}

export function History({admin}) {
  const [type, setType] = useState(''), [q, setQ] = useState('');
  const [d, load, err] = useLoad(`/transactions?type=${type}&q=${encodeURIComponent(q)}`);
  const remove = async t => {
    if (!confirm('Delete this history record? Roll lengths will NOT change.')) return;
    try { await api.del('/transactions/' + t._id); load(); } catch (e) { alert(e.message); }
  };
  return <><Head t="Stock history" sub="Every receipt, cut, adjustment and damage write-off." />
    <div className="bar-row"><input type="search" placeholder="Search product, SKU or roll ID" value={q} onChange={e => setQ(e.target.value)} aria-label="Search history" />
      <select value={type} onChange={e => setType(e.target.value)} aria-label="Filter by type"><option value="">All movements</option><option value="receipt">Stock received</option><option value="cut">Stock consumed (cuts)</option><option value="adjustment">Adjustments</option><option value="damage">Damaged</option></select></div>
    <Note m={err && { t: 'err', x: err }} />
    <Table head={['Date and time', 'Type', 'Product', 'Roll', 'Length (m)', 'Before → after (m)', 'Vendor / note','']} empty={d && !d.length && 'No movements found.'}>
      {d?.map(t => <tr key={t._id}><td>{dt(t.createdAt)}</td><td><span className={'tag ' + t.type}>{{ receipt: 'Received', cut: 'Cut', adjustment: 'Adjusted', damage: 'Damaged' }[t.type]}</span></td>
        <td>{t.product?.name}<br /><small>{t.product?.sku}</small></td><td>{t.rollId}</td><td>{fmt(t.length)}</td><td>{fmt(t.before)} → {fmt(t.after)}</td><td>{t.vendor?.name || t.note || '—'}</td>{admin && <td><button className="btn sm danger" onClick={() => remove(t)}>Delete</button></td>}</tr>)}
    </Table></>;
}

export function Dashboard() {
  const [d, , err] = useLoad('/dashboard');
  if (!d) return <><Head t="Dashboard" /><Note m={err && { t: 'err', x: err }} /></>;
  const stats = [['Products', `${d.products}`, `${d.active} active`], ['Available rolls', fmt(d.rolls)], ['Available inventory', fmt(d.metres) + ' m'], ['Inventory value', inr(d.value)]];
  return <><Head t="Dashboard" sub="Live position of tape stock across all products." />
    <div className="stats">{stats.map(s => <div key={s[0]} className="stat"><span>{s[0]}</span><b>{s[1]}</b>{s[2] && <small>{s[2]}</small>}</div>)}</div>
    <h2>Low-stock products <span className="badge">{d.low.length}</span></h2>
    <Table head={['Product', 'SKU', 'Available (m)', 'Minimum (m)']} empty={!d.low.length && 'Nothing is below its minimum level.'}>
      {d.low.slice(0, 15).map(p => <tr key={p._id}><td>{p.name}</td><td>{p.sku}</td><td className="bad">{fmt(p.metres)}</td><td>{fmt(p.minStock)}</td></tr>)}</Table>
    {d.low.length > 15 && <p className="empty">Showing 15 of {d.low.length}. Use Inventory to filter the rest.</p>}
    <h2>Recent stock movements</h2>
    <Table head={['When', 'Type', 'Product', 'Roll', 'Length (m)']}>{d.recent.map(t => <tr key={t._id}><td>{dt(t.createdAt)}</td><td><span className={'tag ' + t.type}>{t.type}</span></td><td>{t.product?.name}</td><td>{t.rollId}</td><td>{fmt(t.length)}</td></tr>)}</Table></>;
}

const PF = [['name', 'Product name', 'text'], ['sku', 'SKU', 'text'], ['category', 'Tape category / type', 'text'], ['brand', 'Brand / manufacturer', 'text'], ['width', 'Width (mm)', 'number'],
  ['thickness', 'Thickness (mm)', 'number'], ['standardLength', 'Standard roll length (m)', 'number'], ['purchasePrice', 'Purchase price per roll (₹)', 'number'], ['sellingPrice', 'Selling price per roll (₹)', 'number'], ['minStock', 'Minimum stock (m)', 'number']];
export function Products() {
  const [q, setQ] = useState(''), [d, load] = useLoad(`/products?q=${encodeURIComponent(q)}`), [f, setF] = useState(null), [m, setM] = useState();
  const save = async e => { e.preventDefault();
    try { f._id ? await api.put('/products/' + f._id, f) : await api.post('/products', f); setM({ t: 'ok', x: 'Product saved.' }); setF(null); load(); } catch (x) { setM({ t: 'err', x: x.message }); } };
  const toggle = async p => { try { await api.patch(`/products/${p._id}/active`, { active: !p.active }); load(); } catch (x) { setM({ t: 'err', x: x.message }); } };
  return <><Head t="Products" sub="Add, edit or deactivate tape products. Deactivated products stay in history but leave the stock screens." />
    <div className="bar-row"><input type="search" placeholder="Search name or SKU" value={q} onChange={e => setQ(e.target.value)} aria-label="Search products" /><button className="btn tape" onClick={() => { setM(); setF({}); }}>Add product</button></div>
    <Note m={m} />
    {f && <form className="form card" onSubmit={save}><h2>{f._id ? 'Edit product' : 'New product'}</h2>
      {PF.map(([k, l, t]) => <label key={k}>{l}<input type={t} step="any" min={t === 'number' ? 0 : undefined} required={['name', 'sku', 'category', 'standardLength'].includes(k)} value={f[k] ?? ''} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>)}
      <div className="row"><button className="btn tape">Save product</button><button type="button" className="btn ghost" onClick={() => setF(null)}>Cancel</button></div></form>}
    <Table head={['Product', 'SKU', 'Category', 'Brand', 'Size (mm)', 'Roll (m)', 'Buy / sell (₹)', 'Min (m)', 'Status', '']}>
      {d?.map(p => <tr key={p._id} className={p.active ? '' : 'off'}><td>{p.name}</td><td>{p.sku}</td><td>{p.category}</td><td>{p.brand}</td><td>{p.width} × {p.thickness}</td><td>{p.standardLength}</td><td>{fmt(p.purchasePrice)} / {fmt(p.sellingPrice)}</td><td>{p.minStock}</td><td>{p.active ? 'Active' : 'Inactive'}</td>
        <td className="row"><button className="btn sm ghost" onClick={() => { setM(); setF(p); window.scrollTo(0, 0); }}>Edit</button><button className="btn sm ghost" onClick={() => toggle(p)}>{p.active ? 'Deactivate' : 'Activate'}</button></td></tr>)}</Table></>;
}

export function Vendors() {
  const [d, load] = useLoad('/vendors'), [f, setF] = useState(null), [m, setM] = useState(), [open, setOpen] = useState(null), [buys, setBuys] = useState([]);
  const save = async e => { e.preventDefault();
    try { f._id ? await api.put('/vendors/' + f._id, f) : await api.post('/vendors', f); setM({ t: 'ok', x: 'Vendor saved.' }); setF(null); load(); } catch (x) { setM({ t: 'err', x: x.message }); } };
  const view = async v => { if (open === v._id) return setOpen(null); setBuys(await api.get(`/vendors/${v._id}/purchases`)); setOpen(v._id); };
  const prods = [...new Set(buys.map(b => b.product?.name))];
  return <><Head t="Vendors" sub="Contact details, purchase history and the products each vendor supplies." />
    <div className="bar-row"><button className="btn tape" onClick={() => { setM(); setF({}); }}>Add vendor</button></div><Note m={m} />
    {f && <form className="form card" onSubmit={save}><h2>{f._id ? 'Edit vendor' : 'New vendor'}</h2>
      {[['name', 'Vendor name'], ['contactPerson', 'Contact person'], ['phone', 'Phone'], ['email', 'Email'], ['address', 'Address']].map(([k, l]) => <label key={k}>{l}<input required={k === 'name'} type={k === 'email' ? 'email' : 'text'} value={f[k] ?? ''} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>)}
      <div className="row"><button className="btn tape">Save vendor</button><button type="button" className="btn ghost" onClick={() => setF(null)}>Cancel</button></div></form>}
    <Table head={['Vendor', 'Contact', 'Phone', 'Email', '']}>
      {d?.map(v => <><tr key={v._id}><td>{v.name}<br /><small>{v.address}</small></td><td>{v.contactPerson}</td><td>{v.phone}</td><td>{v.email}</td>
        <td className="row"><button className="btn sm ghost" onClick={() => setF(v)}>Edit</button><button className="btn sm ghost" onClick={() => view(v)}>{open === v._id ? 'Hide' : 'Purchases'}</button></td></tr>
        {open === v._id && <tr key={v._id + 'p'}><td colSpan="5"><p><b>Products purchased:</b> {prods.length ? prods.join(', ') : 'None yet'}</p>
          <Table head={['Date', 'Product', 'Roll', 'Length (m)', 'Invoice']} empty={!buys.length && 'No purchases from this vendor yet.'}>
            {buys.map(b => <tr key={b._id}><td>{dt(b.createdAt)}</td><td>{b.product?.name}</td><td>{b.rollId}</td><td>{fmt(b.length)}</td><td>{b.ref || '—'}</td></tr>)}</Table></td></tr>}</>)}</Table></>;
}
