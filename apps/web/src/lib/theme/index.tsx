'use client';

import React, { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, ReactNode } from 'react';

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

interface ThemeProviderProps {
  children: ReactNode;
  initialTheme?: ThemePreference;
}

export function ThemeProvider({ children, initialTheme = 'SYSTEM' }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<ThemePreference>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('lifeos_theme') as ThemePreference | null;
      if (stored === 'LIGHT' || stored === 'DARK' || stored === 'SYSTEM') {
        return stored;
      }
    }
    return initialTheme;
  });

  const systemIsDark = useSyncExternalStore(
    subscribeSystemTheme,
    getSystemThemeSnapshot,
    getSystemThemeServerSnapshot
  );

  const resolvedTheme: ResolvedTheme =
    theme === 'SYSTEM' ? (systemIsDark ? 'DARK' : 'LIGHT') : theme;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (theme === 'SYSTEM') {
        root.removeAttribute('data-theme');
      } else {
        root.setAttribute('data-theme', theme.toLowerCase());
      }
      try {
        localStorage.setItem('lifeos_theme', theme);
      } catch {
        // Storage unavailable
      }
    }
  }, [theme]);

  // Stable identity for the same reason as setLocale: an unstable setter
  // re-triggered the auth provider's preference sync and reverted the switch.
  const setTheme = useCallback((newTheme: ThemePreference) => {
    setThemeState(newTheme);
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
