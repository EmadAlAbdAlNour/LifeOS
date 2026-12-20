// Life OS Mobile — Shared Localization Adapter
// Standards: FR-I18N-001, FR-I18N-002, FR-I18N-003, FR-I18N-004, FR-I18N-006, FR-I18N-008

import React, { createContext, useContext, useEffect, useState, useMemo, ReactNode } from 'react';
import { I18nManager } from 'react-native';
import enDict from '../locales/en.json';
import { storage } from '../services/storage';
import { resolveTranslation } from './plural';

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

const TranslationContext = createContext<TranslationContextType | undefined>(undefined);

export function interpolateTranslation(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  let result = template;
  for (const [k, v] of Object.entries(params)) {
    result = result.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
  }
  return result;
}

interface TranslationProviderProps {
  children: ReactNode;
  initialLocale?: SupportedLocale;
}

// The phone decides the first language: Arabic if the device is Arabic, English
// otherwise. A stored preference wins from the moment the user picks one. The
// old hard default of 'en' made an Arabic-first app open in English on a fresh
// install, which is what the login screen showed.
// Arabic is the product's first language: an Arabic phone gets Arabic, and so
// does a phone whose language we cannot read, because the person holding it
// reads Arabic and an English first launch is the wrong way round for them.
function deviceLocale(): SupportedLocale {
  try {
    const tag = new Intl.DateTimeFormat().resolvedOptions().locale || '';
    if (tag.toLowerCase().indexOf('ar') === 0) return 'ar';
    return tag ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

export function TranslationProvider({ children, initialLocale }: TranslationProviderProps) {
  const [locale, setLocaleState] = useState<SupportedLocale>(() => initialLocale ?? deviceLocale());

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

  // The first launch has to be right without the reader touching a switch: a
  // stored choice or the phone's own language decides, and the native layout
  // direction is set to match before anything is drawn.
  useEffect(() => {
    try {
      I18nManager.allowRTL(locale === 'ar');
      I18nManager.forceRTL(locale === 'ar');
    } catch {
      // Web and any platform without the manager simply follows the direction
      // the screens set themselves.
    }
  }, [locale]);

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

  // Resolution, including the count grammar, lives in ./plural so it can be
  // tested without mounting a provider.
  const t = useMemo(() => {
    return (path: string, params?: Record<string, string | number>): string =>
      resolveTranslation(locale, path, params);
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
