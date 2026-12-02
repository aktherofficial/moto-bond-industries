import { NavLink, Routes, Route, Navigate, Link } from 'react-router-dom';
import { useEffect } from 'react';
import { Dashboard, Inventory, AddStock, Cut, History, Products, Vendors } from './views';
export default function Portal({ role }) {
  const admin = role === 'admin';
  const tabs = [...(admin ? [['dashboard', 'Dashboard', <Dashboard />]] : []),
    ['inventory', 'Inventory', <Inventory admin={admin} />], ['add-stock', 'Add stock', <AddStock />], ['cut', 'Cut tape', <Cut />], ['history', 'Stock history', <History admin={admin}/>],
    ...(admin ? [['products', 'Products', <Products />], ['vendors', 'Vendors', <Vendors />]] : [])];
  useEffect(() => { document.title = `${admin ? 'Admin' : 'Employee'} Portal | Motobond Industries`; }, [admin]);
  return <div className="shell">
    <aside><Link to="/" className="logo"><i />Motobond</Link><small>{admin ? 'Admin portal' : 'Employee portal'}</small>
      {tabs.map(t => <NavLink key={t[0]} to={`/${role}/${t[0]}`}>{t[1]}</NavLink>)}
      <Link to={admin ? '/employee' : '/admin'} className="other">{admin ? 'Employee portal' : 'Admin portal'}</Link></aside>
    <main><Routes>{tabs.map(t => <Route key={t[0]} path={t[0]} element={t[2]} />)}
      <Route path="*" element={<Navigate to={`/${role}/${tabs[0][0]}`} replace />} /></Routes></main>
  </div>;
}
