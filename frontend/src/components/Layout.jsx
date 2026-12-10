import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABEL } from '../api';
import InstallButton from './InstallButton';

// Menu theo vai trò. Các Sprint sau thêm mục: Công nợ, Báo cáo, Chatbot...
const LANDLORD_MENU = [
  { to: '/dashboard', label: 'Tổng quan', icon: '▦' },
  { to: '/rooms', label: 'Phòng', icon: '⌂' },
  { to: '/tenants', label: 'Người thuê', icon: '☺' },
  { to: '/contracts', label: 'Hợp đồng', icon: '✎' },
  { to: '/readings', label: 'Điện nước', icon: '⚡' },
  { to: '/invoices', label: 'Hóa đơn', icon: '₫' },
  { to: '/pricing', label: 'Đơn giá', icon: '⚖' },
];
const MENU = {
  landlord: LANDLORD_MENU,
  admin: [{ to: '/users', label: 'Tài khoản', icon: '⚙' }, ...LANDLORD_MENU],
  tenant: [
    { to: '/my-room', label: 'Phòng của tôi', icon: '⌂' },
    { to: '/my-invoices', label: 'Hóa đơn', icon: '₫' },
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="app">
      <header className="topbar">
        <button className="menu-btn" onClick={() => setOpen(!open)} aria-label="Mở menu">☰</button>
        <span className="brand">Nhà trọ</span>
        <div className="topbar-right">
          <InstallButton />
          <NavLink to="/profile" className="user-chip">
            {user.full_name} <small>{ROLE_LABEL[user.role]}</small>
          </NavLink>
          <button className="btn btn-ghost" onClick={() => { logout(); navigate('/login'); }}>Đăng xuất</button>
        </div>
      </header>

      <aside className={`sidebar ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
        <nav>
          {MENU[user.role].map((m) => (
            <NavLink key={m.to} to={m.to} className="nav-item">
              <span className="nav-icon">{m.icon}</span>{m.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      {open && <div className="backdrop" onClick={() => setOpen(false)} />}

      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
