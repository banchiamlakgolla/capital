import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api.me();
      setUser(me);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
    const onUnauthorized = () => setUser(null);
    window.addEventListener('capital:unauthorized', onUnauthorized);
    return () => window.removeEventListener('capital:unauthorized', onUnauthorized);
  }, [loadMe]);

  const login = async (identifier, password) => {
    const res = await api.login(identifier, password);
    setToken(res.access_token);
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    try {
      if (getToken()) await api.logout();
    } catch {
      // still clear local session
    } finally {
      setToken(null);
      setUser(null);
    }
  };

  const hasRole = (role) => Boolean(user?.roles?.includes(role));
  const isOwner = hasRole('owner');

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, hasRole, isOwner }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
