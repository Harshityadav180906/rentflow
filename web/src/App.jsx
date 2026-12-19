import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppShell from './components/AppShell';

import LoginPage from './pages/LoginPage';
import NoticesPage from './pages/NoticesPage';
import NotificationsPage from './pages/NotificationsPage';

import AdminDashboard from './pages/admin/AdminDashboard';
import PropertiesPage from './pages/admin/PropertiesPage';
import TenantsPage from './pages/admin/TenantsPage';
import MetersPage from './pages/admin/MetersPage';
import BillsPage from './pages/admin/BillsPage';
import PaymentsPage from './pages/admin/PaymentsPage';
import TicketsPage from './pages/admin/TicketsPage';
import SettingsPage from './pages/admin/SettingsPage';

import TenantDashboard from './pages/tenant/TenantDashboard';
import MyBillsPage from './pages/tenant/MyBillsPage';
import MyPaymentsPage from './pages/tenant/MyPaymentsPage';
import MyTicketsPage from './pages/tenant/MyTicketsPage';
import MyProfilePage from './pages/tenant/MyProfilePage';

function RootRedirect() {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={user?.role === 'admin' ? '/admin' : '/tenant'} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/login" element={<LoginPage />} />

              {/* Shared Authenticated Routes */}
              <Route element={<ProtectedRoute />}>
                <Route element={<AppShell />}>
                  <Route path="/notices" element={<NoticesPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                </Route>
              </Route>

              {/* Admin Routes */}
              <Route element={<ProtectedRoute role="admin" />}>
                <Route path="/admin" element={<AppShell />}>
                  <Route index element={<AdminDashboard />} />
                  <Route path="properties" element={<PropertiesPage />} />
                  <Route path="tenants" element={<TenantsPage />} />
                  <Route path="meters" element={<MetersPage />} />
                  <Route path="bills" element={<BillsPage />} />
                  <Route path="payments" element={<PaymentsPage />} />
                  <Route path="tickets" element={<TicketsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>
              </Route>

              {/* Tenant Routes */}
              <Route element={<ProtectedRoute role="tenant" />}>
                <Route path="/tenant" element={<AppShell />}>
                  <Route index element={<TenantDashboard />} />
                  <Route path="bills" element={<MyBillsPage />} />
                  <Route path="payments" element={<MyPaymentsPage />} />
                  <Route path="tickets" element={<MyTicketsPage />} />
                  <Route path="profile" element={<MyProfilePage />} />
                </Route>
              </Route>

              <Route path="*" element={<RootRedirect />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
