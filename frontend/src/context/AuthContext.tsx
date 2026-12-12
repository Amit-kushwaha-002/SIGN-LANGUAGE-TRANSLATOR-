import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { AuthSession } from '../types';
import { useThemeSettings } from './ThemeSettingsContext';

interface AuthContextValue {
  session: AuthSession;
  loading: boolean;
  backendOnline: boolean;
  refreshSession: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: {
    email: string;
    username: string;
    full_name: string;
    password: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  continueAsGuest: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession>({
    authenticated: false,
    mode: 'guest',
    user: null,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const { loadServerSettings } = useThemeSettings();

  const refreshSession = useCallback(async () => {
    try {
      const me = await api.getMe();
      setSession(me);
      setBackendOnline(true);
      if (me.authenticated) {
        await loadServerSettings();
      }
    } catch {
      setBackendOnline(false);
    } finally {
      setLoading(false);
    }
  }, [loadServerSettings]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const res = await api.login({ identifier, password });
      setSession(res);
      setBackendOnline(true);
      await loadServerSettings();
    },
    [loadServerSettings],
  );

  const register = useCallback(
    async (payload: {
      email: string;
      username: string;
      full_name: string;
      password: string;
    }) => {
      const res = await api.register(payload);
      setSession(res);
      setBackendOnline(true);
      await loadServerSettings();
    },
    [loadServerSettings],
  );

  const logout = useCallback(async () => {
    await api.logout();
    const guest = await api.startGuest();
    setSession(guest);
  }, []);

  const continueAsGuest = useCallback(async () => {
    const guest = await api.startGuest();
    setSession(guest);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        backendOnline,
        refreshSession,
        login,
        register,
        logout,
        continueAsGuest,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
