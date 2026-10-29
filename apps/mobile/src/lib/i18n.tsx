// Life OS Mobile — Shared Localization Adapter
// Standards: FR-I18N-001, FR-I18N-002, FR-I18N-003, FR-I18N-004, FR-I18N-006, FR-I18N-008

import React, { createContext, useContext, useEffect, useState, useMemo, ReactNode } from 'react';
import { I18nManager } from 'react-native';
import enDict from '../locales/en.json';
import arDict from '../locales/ar.json';
import { storage } from '../services/storage';

export type SupportedLocale = 'en' | 'ar';
export type TranslationDictionary = typeof enDict;

interface TranslationContextType {
  locale: SupportedLocale;
  setLocale: (locale: SupportedLocale) => Promise<void>;
  t: (path: string, params?: Record<string, string | number>) => string;
  isRTL: boolean;
  textAlign: 'left' | 'right';
  rowDirection: 'row' | 'row-reverse';
}

const dictionaries: Record<SupportedLocale, Record<string, unknown>> = {
  en: enDict as Record<string, unknown>,
  ar: arDict as Record<string, unknown>,
};

const TranslationContext = createContext<TranslationContextType | undefined>(undefined);

export function interpolateTranslation(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  let result = template;
  for (const [k, v] of Object.entries(params)) {
    result = result.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
  }
  return result;
}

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
  const [locale, setLocaleState] = useState<SupportedLocale>(initialLocale);

  useEffect(() => {
    // Load persisted locale preference from secure storage
    let mounted = true;
    storage.getLocale().then((saved) => {
      if (mounted && saved && (saved === 'en' || saved === 'ar')) {
        setLocaleState(saved as SupportedLocale);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const isRTL = locale === 'ar';

  const setLocale = async (newLocale: SupportedLocale) => {
    setLocaleState(newLocale);
    await storage.setLocale(newLocale);
    // Note: React Native I18nManager.forceRTL requires app restart for native layout,
    // but in-app style-level RTL (flexDirection, textAlign) adapts reactively immediately.
    try {
      I18nManager.allowRTL(newLocale === 'ar');
      I18nManager.forceRTL(newLocale === 'ar');
    } catch {
      // Ignored in test/mock environments
    }
  };

  const t = useMemo(() => {
    return (path: string, params?: Record<string, string | number>): string => {
      const activeDict = dictionaries[locale] || dictionaries.en;
      let template = getNestedValue(activeDict, path);

      // Fallback to English if missing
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
      isRTL,
      textAlign: isRTL ? ('right' as const) : ('left' as const),
      rowDirection: isRTL ? ('row-reverse' as const) : ('row' as const),
    }),
    [locale, isRTL, t]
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
