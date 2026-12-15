'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { useAuth } from '@/lib/auth/auth-context';
import {
  Home,
  BarChart3,
  CheckSquare,
  FolderKanban,
  Target,
  Repeat,
  Wallet,
  FileText,
  Settings,
  Globe,
  Sun,
  Moon,
  Monitor,
  LogOut,
  type LucideIcon,
} from 'lucide-react';

interface NavItem {
  href: string;
  translationKey: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', translationKey: 'nav.home', icon: Home },
  { href: '/review', translationKey: 'nav.review', icon: BarChart3 },
  { href: '/tasks', translationKey: 'nav.tasks', icon: CheckSquare },
  { href: '/projects', translationKey: 'nav.projects', icon: FolderKanban },
  { href: '/goals', translationKey: 'nav.goals', icon: Target },
  { href: '/habits', translationKey: 'nav.habits', icon: Repeat },
  { href: '/finances', translationKey: 'nav.finances', icon: Wallet },
  { href: '/notes', translationKey: 'nav.notes', icon: FileText },
  { href: '/settings', translationKey: 'nav.settings', icon: Settings },
];

export function Sidebar({ isOpen, onClose }: { isOpen?: boolean; onClose?: () => void }) {
  const pathname = usePathname();
  const { t, locale, setLocale } = useTranslation();
  const { theme, setTheme } = useTheme();
  const { updatePreferences, logout } = useAuth();

  // On a phone the header keeps only the menu button, so the language, theme
  // and sign-out controls live here instead, at the bottom of the drawer.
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

  const ThemeIcon = theme === 'LIGHT' ? Sun : theme === 'DARK' ? Moon : Monitor;
  const themeLabel = theme === 'LIGHT' ? t('theme.light') : theme === 'DARK' ? t('theme.dark') : t('theme.system');

  // Navigation closes the drawer: a link click, a back gesture and a redirect
  // all land here, so the overlay never stays over the page it just opened.
  useEffect(() => {
    onClose?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
            backdropFilter: 'blur(4px)',
            zIndex: 'var(--z-drawer-backdrop, 90)',
          }}
          className="app-sidebar-backdrop"
          aria-hidden="true"
        />
      )}

      <aside
        className="app-sidebar"
        data-open={isOpen ? 'true' : 'false'}
        aria-label={t('common.navigation')}
      >
        {/* Brand / Logo */}
        <Link
          href="/"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            padding: '0 var(--space-3)',
            marginBottom: 'var(--space-8)',
            textDecoration: 'none',
          }}
        >
          <Image
            src="/icon.svg"
            alt="Life OS"
            width={32}
            height={32}
            style={{
              borderRadius: 'var(--radius-md)',
              display: 'block',
              boxShadow: '0 2px 8px rgba(0, 229, 255, 0.2)',
            }}
          />
          <div>
            <span
              style={{
                fontSize: 'var(--font-size-base)',
                fontWeight: 'var(--font-weight-bold)',
                letterSpacing: '-0.02em',
                color: 'var(--color-text-primary)',
              }}
            >
              Life OS
            </span>
          </div>
        </Link>

        {/* Navigation Items */}
        <nav
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-1)',
            flex: 1,
          }}
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || pathname?.startsWith(`${item.href}/`);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={isActive ? 'page' : undefined}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-3)',
                  padding: 'var(--space-2) var(--space-3)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: 'var(--font-size-sm)',
                  fontWeight: isActive
                    ? 'var(--font-weight-semibold)'
                    : 'var(--font-weight-normal)',
                  color: isActive
                    ? 'var(--color-accent-primary)'
                    : 'var(--color-text-secondary)',
                  backgroundColor: isActive
                    ? 'var(--color-bg-elevated)'
                    : 'transparent',
                  textDecoration: 'none',
                  transition:
                    'background-color var(--motion-duration-fast) var(--motion-ease-out), color var(--motion-duration-fast) var(--motion-ease-out)',
                  minHeight: '40px',
                }}
              >
                <Icon
                  size={18}
                  strokeWidth={isActive ? 2.25 : 1.75}
                  aria-hidden="true"
                  style={{ flexShrink: 0 }}
                />
                <span>{t(item.translationKey)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="app-sidebar-actions">
          <button type="button" className="app-sidebar-action" onClick={toggleLanguage}>
            <Globe size={18} aria-hidden="true" />
            <span>{locale === 'en' ? 'العربية' : 'English'}</span>
          </button>
          <button type="button" className="app-sidebar-action" onClick={cycleTheme}>
            <ThemeIcon size={18} aria-hidden="true" />
            <span>{themeLabel}</span>
          </button>
          {logout ? (
            <button type="button" className="app-sidebar-action" onClick={() => void logout()}>
              <LogOut size={18} aria-hidden="true" />
              <span>{t('nav.logout')}</span>
            </button>
          ) : null}
        </div>
      </aside>
    </>
  );
}
