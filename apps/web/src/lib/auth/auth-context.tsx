'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { UserDto, LoginInput, RegisterInput, UpdateUserPreferencesInput } from '@lifeos/contracts';
import { apiClient } from '@/lib/api';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

interface AuthContextValue {
  user: UserDto | null;
  isLoading: boolean;
  login: (credentials: LoginInput) => Promise<UserDto>;
  register: (data: RegisterInput) => Promise<UserDto>;
  logout: () => Promise<void>;
  updatePreferences: (prefs: UpdateUserPreferencesInput) => Promise<UserDto>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { setLocale } = useTranslation();
  const { setTheme } = useTheme();

  const syncPreferencesToUi = useCallback(
    (userData: UserDto) => {
      if (userData.preferences?.locale) {
        setLocale(userData.preferences.locale);
      }
      if (userData.preferences?.theme) {
        setTheme(userData.preferences.theme);
      }
    },
    [setLocale, setTheme]
  );

  const refreshUser = useCallback(async () => {
    try {
      const userData = await apiClient.auth.me();
      setUser(userData);
      syncPreferencesToUi(userData);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, [syncPreferencesToUi]);

  useEffect(() => {
    let active = true;
    apiClient.auth
      .me()
      .then((userData) => {
        if (active) {
          setUser(userData);
          syncPreferencesToUi(userData);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [syncPreferencesToUi]);

  const login = useCallback(
    async (credentials: LoginInput): Promise<UserDto> => {
      const authResponse = await apiClient.auth.login(credentials);
      setUser(authResponse.user);
      syncPreferencesToUi(authResponse.user);
      return authResponse.user;
    },
    [syncPreferencesToUi]
  );

  const register = useCallback(
    async (data: RegisterInput): Promise<UserDto> => {
      const authResponse = await apiClient.auth.register(data);
      setUser(authResponse.user);
      syncPreferencesToUi(authResponse.user);
      return authResponse.user;
    },
    [syncPreferencesToUi]
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await apiClient.auth.logout();
    } catch {
      // Continue to clear local state even if server logout errored
    } finally {
      setUser(null);
      // A document load, so the router cache cannot serve an authenticated
      // page from before the logout.
      if (typeof window !== 'undefined') {
        window.location.assign('/login');
      }
    }
  }, []);

  const updatePreferences = useCallback(
    async (prefs: UpdateUserPreferencesInput): Promise<UserDto> => {
      const updatedUser = await apiClient.auth.updatePreferences(prefs);
      setUser(updatedUser);
      syncPreferencesToUi(updatedUser);
      return updatedUser;
    },
    [syncPreferencesToUi]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        register,
        logout,
        updatePreferences,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
