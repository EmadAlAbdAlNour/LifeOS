// Life OS Mobile — Authentication Context & Provider
// Standards: NFR-SEC-002, NFR-SEC-003, NFR-ERR-001

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import type {
  UserDto,
  LoginInput,
  RegisterInput,
  UpdateUserPreferencesInput,
} from '@lifeos/contracts';
import { shouldClearAuthTokens } from '../lib/auth-guard';
import { apiClient, onAuthFailure } from '../services/api';
import { storage } from '../services/storage';

interface AuthContextType {
  user: UserDto | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (input: LoginInput) => Promise<boolean>;
  register: (input: RegisterInput) => Promise<boolean>;
  logout: () => Promise<void>;
  updatePreferences: (input: UpdateUserPreferencesInput) => Promise<UserDto | null>;
  refreshUser: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// A secure-storage read that never returns would leave isLoading true forever,
// and the login button spins from the moment the screen opens. Bound the reads
// so a stuck Keystore looks like "no token" instead of a dead screen.
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    try {
      const accessToken = await withTimeout(storage.getAccessToken(), 8000, null);
      const refreshToken = await withTimeout(storage.getRefreshToken(), 8000, null);

      if (!accessToken && !refreshToken) {
        setUser(null);
        setIsLoading(false);
        return;
      }

      // If access token is expired, apiClient.auth.me() triggers automatic token refresh
      const profile = await apiClient.auth.me();
      setUser(profile);
    } catch (err: unknown) {
      setUser(null);
      // Only clear stored credentials on definitive 401 Unauthorized (expired or revoked refresh token).
      // Generic 403 (e.g. CSRF/WAF), 429 rate limits, 5xx server errors, or network drops must preserve stored credentials.
      if (shouldClearAuthTokens(err)) {
        await storage.clearAuthTokens();
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // A rejected session used to leave the app signed in with a token the server
  // no longer accepts: every screen then failed to load while the app kept
  // showing its own chrome, and only a restart got back to the sign-in screen.
  useEffect(
    () =>
      onAuthFailure(() => {
        setUser(null);
        setIsLoading(false);
      }),
    []
  );

  const login = async (input: LoginInput): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.auth.login(input);
      setUser(res.user);
      if (res.tokens) {
        await storage.setAccessToken(res.tokens.accessToken);
        if (res.tokens.refreshToken) {
          await storage.setRefreshToken(res.tokens.refreshToken);
        }
      }
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Login failed';
      setError(message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (input: RegisterInput): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.auth.register(input);
      setUser(res.user);
      if (res.tokens) {
        await storage.setAccessToken(res.tokens.accessToken);
        if (res.tokens.refreshToken) {
          await storage.setRefreshToken(res.tokens.refreshToken);
        }
      }
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Registration failed';
      setError(message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async (): Promise<void> => {
    setIsLoading(true);
    try {
      const refreshToken = await storage.getRefreshToken();
      await apiClient.auth.logout(refreshToken || undefined);
    } catch {
      // Ignored
    } finally {
      await storage.clearAuthTokens();
      setUser(null);
      setIsLoading(false);
    }
  };

  const updatePreferences = async (
    input: UpdateUserPreferencesInput
  ): Promise<UserDto | null> => {
    try {
      const updated = await apiClient.auth.updatePreferences(input);
      setUser(updated);
      return updated;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Preferences update failed';
      setError(message);
      return null;
    }
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        error,
        login,
        register,
        logout,
        updatePreferences,
        refreshUser,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
