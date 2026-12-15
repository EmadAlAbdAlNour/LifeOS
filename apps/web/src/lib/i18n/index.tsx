'use client';

import React, { createContext, useCallback, useContext, useEffect, useState, useMemo, ReactNode } from 'react';
import enDict from '../../locales/en.json';
import arDict from '../../locales/ar.json';

export type SupportedLocale = 'en' | 'ar';

export type TranslationDictionary = typeof enDict;

interface TranslationContextType {
  locale: SupportedLocale;
  setLocale: (locale: SupportedLocale) => void;
  t: (path: string, params?: Record<string, string | number>) => string;
  isRtl: boolean;
}

const dictionaries: Record<SupportedLocale, Record<string, unknown>> = {
  en: enDict as Record<string, unknown>,
  ar: arDict as Record<string, unknown>,
};

const TranslationContext = createContext<TranslationContextType | undefined>(undefined);

function getNestedValue(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split('.');
  let current: unknown = obj;

  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }

  return typeof current === 'string' ? current : undefined;
}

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
  }, [locale, isRtl]);

  // Stable identity: consumers sync preferences from this in effects, and a
  // new function on every render made those effects re-run and undo the
  // header's language switch.
  const setLocale = useCallback((newLocale: SupportedLocale) => {
    setLocaleState(newLocale);
  }, []);

  const t = useMemo(() => {
    return (path: string, params?: Record<string, string | number>): string => {
      const activeDict = dictionaries[locale] || dictionaries.en;
      let template = getNestedValue(activeDict, path);

      // Fallback to English if key missing in active locale
      if (template === undefined) {
        template = getNestedValue(dictionaries.en, path);
      }

      if (template === undefined) {
        return path;
      }

      if (params) {
        for (const [k, v] of Object.entries(params)) {
          template = template.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        }
      }

      return template;
    };
  }, [locale]);

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t,
      isRtl,
    }),
    [locale, isRtl, t]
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
