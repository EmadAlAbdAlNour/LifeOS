'use client';

import React, { createContext, useCallback, useContext, useEffect, ReactNode } from 'react';
import { useMediaQuery, useStoredString, writeStoredString } from '@/lib/browser-store';

const THEME_STORAGE_KEY = 'lifeos_theme';
const THEMES = ['LIGHT', 'DARK', 'SYSTEM'] as const;

export type ThemePreference = 'LIGHT' | 'DARK' | 'SYSTEM';
export type ResolvedTheme = 'LIGHT' | 'DARK';

interface ThemeContextType {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: ReactNode;
  initialTheme?: ThemePreference;
}

export function ThemeProvider({ children, initialTheme = 'SYSTEM' }: ThemeProviderProps) {
  // Browser-only state, read the one safe way: the server renders the
  // provider's initial theme and the reader's stored choice takes over after
  // the first render instead of contradicting the markup that arrived.
  const theme = useStoredString(THEME_STORAGE_KEY, THEMES, initialTheme) as ThemePreference;
  const systemIsDark = useMediaQuery('(prefers-color-scheme: dark)');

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
    writeStoredString(THEME_STORAGE_KEY, newTheme);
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
