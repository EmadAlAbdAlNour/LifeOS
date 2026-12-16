'use client';

import React from 'react';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { useAuth } from '@/lib/auth/auth-context';
import { Button } from '@/components/ui/button';
import { Sun, Moon, Monitor, Menu, LogOut, Globe } from 'lucide-react';

interface TopbarProps {
  onToggleSidebar?: () => void;
  userEmail?: string;
  onLogout?: () => void;
}

export function Topbar({ onToggleSidebar, userEmail, onLogout }: TopbarProps) {
  const { locale, setLocale, t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const { updatePreferences } = useAuth();

  // The header applies the change immediately and persists it, so it cannot
  // disagree with Settings after a reload. A failed save leaves the session
  // preference in place rather than snapping the UI back.
  const persistPreferences = async (preferences: { locale?: 'en' | 'ar'; theme?: 'LIGHT' | 'DARK' | 'SYSTEM' }) => {
    try {
      await updatePreferences(preferences);
    } catch {
      // Keep the local preference for this session.
    }
  };

  const toggleLanguage = () => {
    const nextLocale = locale === 'en' ? 'ar' : 'en';
    setLocale(nextLocale);
    void persistPreferences({ locale: nextLocale });
  };

  const cycleTheme = () => {
    const nextTheme = theme === 'LIGHT' ? 'DARK' : theme === 'DARK' ? 'SYSTEM' : 'LIGHT';
    setTheme(nextTheme);
    void persistPreferences({ theme: nextTheme });
  };

  const themeLabel =
    theme === 'LIGHT'
      ? t('theme.light')
      : theme === 'DARK'
      ? t('theme.dark')
      : t('theme.system');

  const ThemeIcon = theme === 'LIGHT' ? Sun : theme === 'DARK' ? Moon : Monitor;

  return (
    <header
      className="app-topbar"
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
            <Menu size={18} />
          </Button>
        )}
      </div>

      {/* Actions: Language, Theme, User. Below the tablet breakpoint this
          whole group moves into the drawer so nothing clips on a 320px phone. */}
      <div className="app-topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        {/* Language Switcher */}
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleLanguage}
          aria-label={`${t('language.title')}: ${locale === 'en' ? 'العربية' : 'English'}`}
          style={{
            fontWeight: 'var(--font-weight-medium)',
            fontSize: 'var(--font-size-xs)',
            padding: 'var(--space-1) var(--space-3)',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
          }}
        >
          <Globe size={14} aria-hidden="true" />
          <span>{locale === 'en' ? 'العربية' : 'English'}</span>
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
          <ThemeIcon size={14} aria-hidden="true" />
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
              className="app-topbar-email"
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
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-1)',
                }}
              >
                <LogOut size={13} aria-hidden="true" />
                <span>{t('auth.logout')}</span>
              </Button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
