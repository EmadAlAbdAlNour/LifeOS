'use client';

import React from 'react';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { Button } from '@/components/ui/button';

interface TopbarProps {
  onToggleSidebar?: () => void;
  userEmail?: string;
  onLogout?: () => void;
}

export function Topbar({ onToggleSidebar, userEmail, onLogout }: TopbarProps) {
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

  const themeIcon = theme === 'LIGHT' ? '􀆮' : theme === 'DARK' ? '􀆺' : '􀢌';

  return (
    <header
      style={{
        height: '64px',
        borderBottom: '1px solid var(--color-border-subtle)',
        backgroundColor: 'var(--color-bg-surface)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 var(--space-6)',
        position: 'sticky',
        top: 0,
        zIndex: 'var(--z-sticky, 40)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        {onToggleSidebar && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleSidebar}
            aria-label="Toggle Navigation"
            style={{ padding: 'var(--space-2)' }}
          >
            ☰
          </Button>
        )}
      </div>

      {/* Actions: Language, Theme, User */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        {/* Language Switcher */}
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleLanguage}
          aria-label={`${t('language.title')}: ${locale === 'en' ? 'Arabic' : 'English'}`}
          style={{
            fontWeight: 'var(--font-weight-medium)',
            fontSize: 'var(--font-size-xs)',
            padding: 'var(--space-1) var(--space-3)',
          }}
        >
          {locale === 'en' ? 'العربية' : 'English'}
        </Button>

        {/* Theme Cycle Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={cycleTheme}
          aria-label={`${t('theme.title')}: ${themeLabel}`}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            fontSize: 'var(--font-size-xs)',
            padding: 'var(--space-1) var(--space-3)',
          }}
        >
          <span aria-hidden="true">{themeIcon}</span>
          <span>{themeLabel}</span>
        </Button>

        {/* User Pill / Logout */}
        {userEmail && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
              marginInlineStart: 'var(--space-2)',
              borderInlineStart: '1px solid var(--color-border-subtle)',
              paddingInlineStart: 'var(--space-3)',
            }}
          >
            <span
              style={{
                fontSize: 'var(--font-size-xs)',
                color: 'var(--color-text-secondary)',
                maxWidth: '140px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={userEmail}
            >
              {userEmail}
            </span>
            {onLogout && (
              <Button
                variant="outline"
                size="sm"
                onClick={onLogout}
                aria-label={t('auth.logout')}
                style={{
                  fontSize: 'var(--font-size-xs)',
                  padding: 'var(--space-1) var(--space-2)',
                }}
              >
                {t('auth.logout')}
              </Button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
