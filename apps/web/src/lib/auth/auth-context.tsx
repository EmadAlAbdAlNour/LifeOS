'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import type { UserDto, LoginInput, RegisterInput, UpdateUserPreferencesInput } from '@lifeos/contracts';
import { apiClient } from '@/lib/api';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { isAuthRoute } from '@/lib/auth/routes';

interface AuthContextValue {
  user: UserDto | null;
  isLoading: boolean;
  /**
   * Why the session could not be established, when it could not be.
   * 'unauthorized' means the server said no, so the answer is the sign-in
   * screen. 'unreachable' means the server could not be asked, which is not
   * the same thing: sending the user to sign in then would bounce them
   * between the gate and the login page for as long as the network is down.
   */
  sessionError: 'unauthorized' | 'unreachable' | null;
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
  const [sessionError, setSessionError] = useState<'unauthorized' | 'unreachable' | null>(null);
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

  // The sign-in and sign-up screens are shown to visitors who, by definition,
  // have no session yet. Asking /me there can only ever answer 401, and a 401
  // the app expects still lands in the browser console as a failed request on
  // the first two pages a new visitor sees. Skip the question where the answer
  // is known, and let sign-in set the user itself.
  //
  // The answer is known from the route, so it is derived here during render
  // rather than written into state from an effect: a visitor on a sign-in
  // screen is not waiting for an answer, whatever happened before this render.
  // `user` itself stays as it is, because sign-in sets it and the sign-in
  // screen navigates when it appears.
  const pathname = usePathname();
  const onAuthRoute = isAuthRoute(pathname ?? '');

  useEffect(() => {
    if (onAuthRoute) {
      return;
    }

    let active = true;

    apiClient.auth
      .me()
      .then((userData) => {
        if (active) {
          setUser(userData);
          setSessionError(null);
          syncPreferencesToUi(userData);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setUser(null);
          const status = (err as { status?: number } | null)?.status;
          setSessionError(status === 401 ? 'unauthorized' : 'unreachable');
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
  }, [onAuthRoute, syncPreferencesToUi]);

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
        isLoading: onAuthRoute ? false : isLoading,
        sessionError,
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
