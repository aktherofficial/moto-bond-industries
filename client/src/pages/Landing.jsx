import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api';
const cats = ['Double-sided foam', 'VHB acrylic', 'Masking', 'Polyester', 'Aluminium foil', 'PVC electrical', 'Cloth', 'Transfer', 'Reflective', 'Protective film'];
const inds = [['Tier 1 automotive suppliers', 'Badges, emblems and trim bonded in volume production runs.'], ['Tier 2 component makers', 'Small-batch and mixed-width tapes cut to the job.'], ['Vehicle branding and stickering', 'Door edges, bonnets, number plates and fleet livery.'], ['Two-wheeler and commercial vehicles', 'Heat- and weather-resistant tapes for exposed panels.']];
const caps = [['200+ tape types', 'Foams, films, foils and transfer tapes in widths from 12 mm to 50 mm.'], ['Cut to length', 'We cut the exact metres you need and return the rest of the roll to stock.'], ['Roll-level traceability', 'Every roll carries its own ID, vendor and remaining length.'], ['Multi-vendor sourcing', 'Each product can be sourced from more than one approved vendor.']];
const meta = { '/': ['Motobond Industries | Automotive Adhesive Tapes', ''], '/products': ['Automotive Tape Products | Motobond Industries', 'products'], '/industries': ['Industries Served | Motobond Industries', 'industries'], '/capabilities': ['Capabilities | Motobond Industries', 'capabilities'], '/contact': ['Contact and Enquiries | Motobond Industries', 'contact'] };
export default function Landing() {
  const { pathname } = useLocation(), [f, setF] = useState({ name: '', email: '', company: '', message: '' }), [m, setM] = useState();
  useEffect(() => { const [t, id] = meta[pathname] || meta['/']; document.title = t; id ? document.getElementById(id)?.scrollIntoView() : window.scrollTo(0, 0); }, [pathname]);
  const send = async e => { e.preventDefault(); try { await api.post('/enquiries', f); setM({ t: 'ok', x: 'Thanks. Our team will reply within one working day.' }); setF({ name: '', email: '', company: '', message: '' }); } catch (x) { setM({ t: 'err', x: x.message }); } };
  return <>
    <header className="nav"><div className="wrap"><Link to="/" className="logo"><i />Motobond Industries</Link>
      <nav aria-label="Main"><Link to="/products">Products</Link><Link to="/industries">Industries</Link><Link to="/capabilities">Capabilities</Link><Link to="/contact">Contact</Link></nav>
      <Link className="btn sm tape" to="/contact">Request a quote</Link></div></header>
    <main>
      <section className="hero"><div className="wrap"><div>
        <h1>The right tape. The exact length. Every metre accounted for.</h1>
        <p>Motobond Industries supplies adhesive tapes for automotive branding and stickering to Tier 1 and Tier 2 suppliers, cut to length and tracked roll by roll.</p>
        <p className="row"><Link className="btn tape" to="/contact">Request a quote</Link><Link className="btn ghost" to="/products">See tape types</Link></p></div>
        <div className="rollcard" aria-label="Example of roll tracking"><small>Roll R-000214</small><h3>100 m − 35 m = 65 m</h3>
          <div className="bar"><b style={{ width: '65%' }} /><u style={{ width: '35%' }} /></div><small>65 m returned to the shelf. 35 m cut for a door-edge job.</small></div></div>
        <div className="ruler" aria-hidden="true" /></section>
      <section className="sec" id="products"><div className="wrap"><h2>Tape for every bonding job</h2><p className="lead">More than 200 tape types across ten families, from foam mounting tapes to protective films.</p>
        <ul className="chips">{cats.map(c => <li key={c}>{c}</li>)}</ul></div></section>
      <section className="sec alt" id="industries"><div className="wrap"><h2>Industries we serve</h2><div className="grid">{inds.map(([t, d]) => <div className="card" key={t}><h3>{t}</h3><p>{d}</p></div>)}</div></div></section>
      <section className="sec" id="capabilities"><div className="wrap"><h2>What we do well</h2><div className="grid">{caps.map(([t, d]) => <div key={t} className="cap"><h3>{t}</h3><p>{d}</p></div>)}</div></div></section>
      <section className="sec alt" id="contact"><div className="wrap two"><div><h2>Tell us what you need to bond</h2><p className="lead">Send the substrate, width and quantity. We will recommend a tape and quote within one working day.</p>
        <p>info@motobondindustries.example<br />+91 00000 00000<br />Motobond Industries, Industrial Estate, India</p></div>
        <form className="form card" onSubmit={send}><label>Name<input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
          <label>Work email<input required type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></label>
          <label>Company<input value={f.company} onChange={e => setF({ ...f, company: e.target.value })} /></label>
          <label>Message<textarea required rows="4" value={f.message} onChange={e => setF({ ...f, message: e.target.value })} /></label>
          <button className="btn tape">Send enquiry</button>{m && <p className={'note ' + m.t} role="status">{m.x}</p>}</form></div></section>
    </main>
    <footer><div className="wrap"><b>Motobond Industries</b><nav aria-label="Footer"><Link to="/products">Products</Link><Link to="/industries">Industries</Link><Link to="/contact">Contact</Link><Link to="/employee">Employee portal</Link><Link to="/admin">Admin portal</Link></nav>
      <small>© {new Date().getFullYear()} Motobond Industries. All rights reserved.</small></div></footer></>;
}
