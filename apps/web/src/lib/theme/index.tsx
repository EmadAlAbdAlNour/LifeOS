'use client';

import React, { createContext, useCallback, useContext, useEffect, useSyncExternalStore, ReactNode } from 'react';

export type ThemePreference = 'LIGHT' | 'DARK' | 'SYSTEM';
export type ResolvedTheme = 'LIGHT' | 'DARK';

interface ThemeContextType {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function subscribeSystemTheme(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function getSystemThemeSnapshot() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getSystemThemeServerSnapshot() {
  return false;
}

// The stored preference is an external store, not React state: it lives in
// localStorage, the server cannot see it, and reading it during the first
// render made the client paint DARK where the server had painted SYSTEM. The
// server snapshot is the provider's initial theme, so the first client render
// matches the markup that arrived, and the stored value takes over after.
const THEME_STORAGE_KEY = 'lifeos_theme';
const themeListeners = new Set<() => void>();

function subscribeStoredTheme(callback: () => void) {
  themeListeners.add(callback);
  if (typeof window === 'undefined') {
    return () => {
      themeListeners.delete(callback);
    };
  }
  window.addEventListener('storage', callback);
  return () => {
    themeListeners.delete(callback);
    window.removeEventListener('storage', callback);
  };
}

function readStoredTheme(fallback: ThemePreference): ThemePreference {
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'LIGHT' || stored === 'DARK' || stored === 'SYSTEM') {
      return stored;
    }
  } catch {
    // Storage unavailable: the provider's initial theme stands.
  }
  return fallback;
}

interface ThemeProviderProps {
  children: ReactNode;
  initialTheme?: ThemePreference;
}

export function ThemeProvider({ children, initialTheme = 'SYSTEM' }: ThemeProviderProps) {
  const getStoredTheme = useCallback(() => readStoredTheme(initialTheme), [initialTheme]);
  const getServerTheme = useCallback(() => initialTheme, [initialTheme]);
  const theme = useSyncExternalStore(subscribeStoredTheme, getStoredTheme, getServerTheme);

  const systemIsDark = useSyncExternalStore(
    subscribeSystemTheme,
    getSystemThemeSnapshot,
    getSystemThemeServerSnapshot
  );

  const resolvedTheme: ResolvedTheme =
    theme === 'SYSTEM' ? (systemIsDark ? 'DARK' : 'LIGHT') : theme;

  // Apply the theme to the document. This effect never writes the stored
  // preference: it runs first with the server's snapshot, and writing that
  // back would overwrite the reader's choice before it is ever read.
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (theme === 'SYSTEM') {
        root.removeAttribute('data-theme');
      } else {
        root.setAttribute('data-theme', theme.toLowerCase());
      }
    }
  }, [theme]);

  // Stable identity for the same reason as setLocale: an unstable setter
  // re-triggered the auth provider's preference sync and reverted the switch.
  const setTheme = useCallback((newTheme: ThemePreference) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, newTheme);
    } catch {
      // Storage unavailable: the choice still holds for this session.
    }
    themeListeners.forEach((listener) => listener());
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
