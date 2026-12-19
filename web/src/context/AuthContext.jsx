import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setOnUnauthorized, setToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [tenantProfile, setTenantProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const clearSession = useCallback(() => {
    setToken('');
    setUser(null);
    setTenantProfile(null);
    setUnreadCount(0);
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!getToken()) return;
    try {
      const res = await api.get('/api/notifications/unread-count');
      setUnreadCount(res?.data?.unreadCount || 0);
    } catch {
      // Ignore silently
    }
  }, []);

  const refreshMe = useCallback(async () => {
    if (!getToken()) {
      clearSession();
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/api/auth/me');
      setUser(res.data.user);
      setTenantProfile(res.data.tenantProfile || null);
      await refreshUnreadCount();
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession, refreshUnreadCount]);

  useEffect(() => {
    setOnUnauthorized(clearSession);
    refreshMe();
  }, [clearSession, refreshMe]);

  const login = async (email, password) => {
    const res = await api.post('/api/auth/login', {
      email,
      password,
      platform: 'web',
    });
    setToken(res.data.token);
    setUser(res.data.user);
    setTenantProfile(res.data.tenantProfile || null);
    await refreshUnreadCount();
    return res.data.user;
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout', {});
    } catch {
      // Proceed with local clear
    } finally {
      clearSession();
    }
  };

  const value = {
    user,
    tenantProfile,
    loading,
    unreadCount,
    setUnreadCount,
    refreshUnreadCount,
    refreshMe,
    login,
    logout,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'admin',
    isTenant: user?.role === 'tenant',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
