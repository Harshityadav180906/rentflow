import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { api, loadStoredToken, saveToken, setOnUnauthorized } from '../lib/api';
import { registerForPushNotificationsAsync } from '../lib/notifications';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [tenantProfile, setTenantProfile] = useState(null);
  const [expoPushToken, setExpoPushToken] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(async () => {
    await saveToken('');
    setUser(null);
    setTenantProfile(null);
    setUnreadCount(0);
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const res = await api.get('/api/notifications/unread-count');
      setUnreadCount(res?.data?.unreadCount || 0);
    } catch {
      // Ignore
    }
  }, []);

  const syncPushTokenToServer = useCallback(async (token) => {
    if (!token) return;
    try {
      await api.post('/api/auth/push-token', {
        expoPushToken: token,
        type: 'expo',
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
      });
    } catch {
      // Non-fatal
    }
  }, []);

  const bootstrap = useCallback(async () => {
    setOnUnauthorized(clearSession);
    const pushToken = await registerForPushNotificationsAsync();
    if (pushToken) setExpoPushToken(pushToken);

    const stored = await loadStoredToken();
    if (!stored) {
      setLoading(false);
      return;
    }

    try {
      const res = await api.get('/api/auth/me');
      setUser(res.data.user);
      setTenantProfile(res.data.tenantProfile || null);
      if (pushToken) await syncPushTokenToServer(pushToken);
      await refreshUnreadCount();
    } catch {
      await clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession, refreshUnreadCount, syncPushTokenToServer]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const login = async (email, password) => {
    const pushToken = expoPushToken || (await registerForPushNotificationsAsync());
    if (pushToken) setExpoPushToken(pushToken);

    const res = await api.post('/api/auth/login', {
      email,
      password,
      expoPushToken: pushToken || undefined,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });

    await saveToken(res.data.token);
    setUser(res.data.user);
    setTenantProfile(res.data.tenantProfile || null);
    await refreshUnreadCount();
    return res.data.user;
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout', { expoPushToken: expoPushToken || undefined });
    } catch {
      // Proceed locally
    } finally {
      await clearSession();
    }
  };

  const refreshProfile = async () => {
    const res = await api.get('/api/auth/me');
    setUser(res.data.user);
    setTenantProfile(res.data.tenantProfile || null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        tenantProfile,
        expoPushToken,
        unreadCount,
        setUnreadCount,
        refreshUnreadCount,
        refreshProfile,
        loading,
        login,
        logout,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        isTenant: user?.role === 'tenant',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
