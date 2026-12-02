import { Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing'; import Portal from './pages/Portal';
export default function App() {
  return <Routes>
    <Route path="/employee/*" element={<Portal role="employee" />} />
    <Route path="/admin/*" element={<Portal role="admin" />} />
    <Route path="*" element={<Landing />} />
  </Routes>;
}
