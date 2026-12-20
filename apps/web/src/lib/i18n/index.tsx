'use client';

import { usePathname } from 'next/navigation';
import React, { createContext, useCallback, useContext, useEffect, useState, useMemo, ReactNode } from 'react';
import enDict from '../../locales/en.json';
import { resolveTranslation, type SupportedLocale } from './plural';

// The resolver, the dictionaries and the count grammar live in ./plural so the
// plural selection can be tested without mounting a component.
export type { SupportedLocale, PluralCategory, PluralForms } from './plural';

export type TranslationDictionary = typeof enDict;

interface TranslationContextType {
  locale: SupportedLocale;
  setLocale: (locale: SupportedLocale) => void;
  t: (path: string, params?: Record<string, string | number>) => string;
  isRtl: boolean;
}

const TranslationContext = createContext<TranslationContextType | undefined>(undefined);

interface TranslationProviderProps {
  children: ReactNode;
  initialLocale?: SupportedLocale;
}

export function TranslationProvider({ children, initialLocale = 'en' }: TranslationProviderProps) {
  const [locale, setLocaleState] = useState<SupportedLocale>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('lifeos_locale') as SupportedLocale | null;
      if (stored === 'en' || stored === 'ar') {
        return stored;
      }
    }
    return initialLocale;
  });

  const isRtl = locale === 'ar';
  const pathname = usePathname();

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('lang', locale);
      document.documentElement.setAttribute('dir', isRtl ? 'rtl' : 'ltr');
      try {
        localStorage.setItem('lifeos_locale', locale);
      } catch {
        // storage disabled or unavailable
      }
    }
    // A client navigation re-applies the server's <html lang="en">, so the
    // attributes are written again on every route change, not only on a
    // language change.
  }, [locale, isRtl, pathname]);

  // Stable identity: consumers sync preferences from this in effects, and a
  // new function on every render made those effects re-run and undo the
  // header's language switch.
  const setLocale = useCallback((newLocale: SupportedLocale) => {
    setLocaleState(newLocale);
  }, []);

  const t = useMemo(() => {
    return (path: string, params?: Record<string, string | number>): string =>
      resolveTranslation(locale, path, params);
  }, [locale]);

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t,
      isRtl,
    }),
    [locale, isRtl, t, setLocale]
  );

  return <TranslationContext.Provider value={value}>{children}</TranslationContext.Provider>;
}

export function useTranslation() {
  const context = useContext(TranslationContext);
  if (!context) {
    throw new Error('useTranslation must be used within a TranslationProvider');
  }
  return context;
}
