import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getInitials } from '../lib/format';
import {
  IconBell,
  IconBuilding,
  IconClose,
  IconGauge,
  IconHome,
  IconLogout,
  IconMegaphone,
  IconMenu,
  IconMoon,
  IconReceipt,
  IconSettings,
  IconSun,
  IconUser,
  IconUsers,
  IconWallet,
  IconWrench,
} from './Icons';

const ADMIN_LINKS = [
  { to: '/admin', label: 'Dashboard', icon: IconHome, end: true },
  { to: '/admin/properties', label: 'Properties', icon: IconBuilding },
  { to: '/admin/tenants', label: 'Tenants & Vault', icon: IconUsers },
  { to: '/admin/meters', label: 'Utility Meters', icon: IconGauge },
  { to: '/admin/bills', label: 'Monthly Bills', icon: IconReceipt },
  { to: '/admin/payments', label: 'Payments', icon: IconWallet },
  { to: '/admin/tickets', label: 'Maintenance', icon: IconWrench },
  { to: '/notices', label: 'Notice Board', icon: IconMegaphone },
  { to: '/notifications', label: 'Notifications', icon: IconBell, showBadge: true },
  { to: '/admin/settings', label: 'Settings', icon: IconSettings },
];

const TENANT_LINKS = [
  { to: '/tenant', label: 'Dashboard', icon: IconHome, end: true },
  { to: '/tenant/bills', label: 'My Bills & Pay', icon: IconReceipt },
  { to: '/tenant/payments', label: 'Payments & Receipts', icon: IconWallet },
  { to: '/tenant/tickets', label: 'Maintenance', icon: IconWrench },
  { to: '/notices', label: 'Notice Board', icon: IconMegaphone },
  { to: '/notifications', label: 'Notifications', icon: IconBell, showBadge: true },
  { to: '/tenant/profile', label: 'Profile & Vault', icon: IconUser },
];

const PAGE_TITLES = {
  '/admin': 'Admin Dashboard',
  '/admin/properties': 'Buildings, Floors & Rooms',
  '/admin/tenants': 'Tenants & Document Vault',
  '/admin/meters': 'Utility Sub-Meters & IoT',
  '/admin/bills': 'Monthly Billing',
  '/admin/payments': 'Payment Approvals & Ledger',
  '/admin/tickets': 'Maintenance Tickets',
  '/admin/settings': 'Property & UPI Settings',
  '/tenant': 'Tenant Portal',
  '/tenant/bills': 'My Bills & UPI Pay',
  '/tenant/payments': 'Payment History & Receipts',
  '/tenant/tickets': 'Maintenance Requests',
  '/tenant/profile': 'My Profile & Document Vault',
  '/notices': 'Building Notice Board',
  '/notifications': 'Notification Center',
};

export default function AppShell() {
  const { user, tenantProfile, isAdmin, unreadCount, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const links = isAdmin ? ADMIN_LINKS : TENANT_LINKS;
  const pageTitle = PAGE_TITLES[location.pathname] || 'RentFlow';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop${sidebarOpen ? ' open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <span className="brand-icon">
              <IconBuilding size={20} />
            </span>
            <div>
              RentFlow
              <span className="brand-role">{isAdmin ? 'Landlord Admin' : 'Tenant Portal'}</span>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            <IconClose size={20} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <div className="nav-section-label">Workspace</div>
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.showBadge && unreadCount > 0 ? (
                  <span className="nav-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="avatar-circle">{getInitials(user?.name)}</div>
            <div style={{ minWidth: 0 }}>
              <div className="font-semibold text-sm truncate" style={{ color: '#fff' }}>
                {user?.name}
              </div>
              <div className="text-xs truncate" style={{ color: '#94a3b8' }}>
                {isAdmin
                  ? user?.email
                  : tenantProfile?.room?.roomNumber
                    ? `Unit ${tenantProfile.room.roomNumber} · ${tenantProfile.building?.code || ''}`
                    : user?.email}
              </div>
            </div>
          </div>
          <button type="button" className="sidebar-logout" onClick={handleLogout}>
            <IconLogout size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <IconMenu size={19} />
            </button>
            <div className="topbar-title truncate">{pageTitle}</div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              title={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {resolvedTheme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
            </button>
            <Link to="/notifications" className="icon-btn" aria-label="Notifications">
              <IconBell size={18} />
              {unreadCount > 0 ? (
                <span className="icon-btn-dot">{unreadCount > 9 ? '9+' : unreadCount}</span>
              ) : null}
            </Link>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
