'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, ReactNode } from 'react';
import enDict from '../../locales/en.json';
import { resolveTranslation, type SupportedLocale } from './plural';
import { useStoredString, writeStoredString } from '@/lib/browser-store';

// Stable identities for the store hook: a new array on every render would be a
// new snapshot function on every render.
const SUPPORTED_LOCALES = ['en', 'ar'] as const;
const LOCALE_STORAGE_KEY = 'lifeos_locale';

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
  // The stored locale is browser-only state: the server renders the provider's
  // initial locale and the client adopts the reader's choice after the first
  // render, through the one store that knows how to do that without a mismatch.
  const locale = useStoredString(
    LOCALE_STORAGE_KEY,
    SUPPORTED_LOCALES,
    initialLocale
  ) as SupportedLocale;

  const isRtl = locale === 'ar';

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('lang', locale);
      document.documentElement.setAttribute('dir', isRtl ? 'rtl' : 'ltr');
    }
  }, [locale, isRtl]);

  // Stable identity: consumers sync preferences from this in effects, and a
  // new function on every render made those effects re-run and undo the
  // header's language switch.
  const setLocale = useCallback((newLocale: SupportedLocale) => {
    writeStoredString(LOCALE_STORAGE_KEY, newLocale);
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
