'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { Button } from '@/components/ui/button';
import { Sun, Moon, Monitor, Globe } from 'lucide-react';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { locale, setLocale, t } = useTranslation();
  const { theme, setTheme } = useTheme();

  const toggleLanguage = () => {
    setLocale(locale === 'en' ? 'ar' : 'en');
  };

  const cycleTheme = () => {
    if (theme === 'LIGHT') setTheme('DARK');
    else if (theme === 'DARK') setTheme('SYSTEM');
    else setTheme('LIGHT');
  };

  const themeLabel =
    theme === 'LIGHT'
      ? t('theme.light')
      : theme === 'DARK'
      ? t('theme.dark')
      : t('theme.system');

  const ThemeIcon = theme === 'LIGHT' ? Sun : theme === 'DARK' ? Moon : Monitor;

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--color-bg-canvas)',
      }}
    >
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: 'var(--space-4) var(--space-6)',
        }}
      >
        <Link
          href="/"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            textDecoration: 'none',
          }}
        >
          <Image
            src="/icon.svg"
            alt="Life OS"
            width={28}
            height={28}
            style={{
              borderRadius: 'var(--radius-md)',
              display: 'block',
              boxShadow: '0 2px 6px rgba(0, 229, 255, 0.25)',
            }}
          />
          <span
            style={{
              fontSize: 'var(--font-size-base)',
              fontWeight: 'var(--font-weight-bold)',
              color: 'var(--color-text-primary)',
            }}
          >
            Life OS
          </span>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleLanguage}
            aria-label={`${t('language.title')}: ${locale === 'en' ? 'العربية' : 'English'}`}
            style={{
              fontSize: 'var(--font-size-xs)',
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-1)',
            }}
          >
            <Globe size={14} aria-hidden="true" />
            <span>{locale === 'en' ? 'العربية' : 'English'}</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={cycleTheme}
            aria-label={`${t('theme.title')}: ${themeLabel}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-1)',
              fontSize: 'var(--font-size-xs)',
            }}
          >
            <ThemeIcon size={14} aria-hidden="true" />
            <span>{themeLabel}</span>
          </Button>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'var(--space-6)',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '400px',
          }}
        >
          {children}
        </div>
      </main>
    </div>
  );
}
