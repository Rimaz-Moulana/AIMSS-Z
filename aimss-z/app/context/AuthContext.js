"use client";
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiGet, apiPost, clearTokens, getDeviceId, getTokens, setTokens } from '@/utils/api';

const AuthContext = createContext({
  user: null,
  loading: true,
  login: async () => {},
  logout: async () => {},
  refreshUser: async () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const { accessToken, refreshToken } = getTokens();
    if (!accessToken && !refreshToken) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiGet('/api/auth/me');
      setUser(data.user);
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (identifier, password) => {
    const deviceId = getDeviceId();
    const deviceName = typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Web Browser';
    const data = await apiPost(
      '/api/auth/login',
      { identifier, password, deviceId, deviceName },
      { skipAuth: true }
    );
    setTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    const { refreshToken } = getTokens();
    try {
      await apiPost('/api/auth/logout', { refreshToken }, { skipAuth: true });
    } catch {
      // ignore
    }
    clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
