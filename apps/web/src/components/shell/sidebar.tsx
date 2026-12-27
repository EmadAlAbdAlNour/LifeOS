'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/auth-context';
import { useTheme } from '@/lib/theme';
import { NavItem } from '@/components/design';
import { BrandMark } from '@/components/design/BrandMark';
import {
  Home,
  CheckSquare,
  Target,
  Flame,
  Folder,
  Wallet,
  FileText,
  BarChart3,
  CalendarDays,
  Inbox,
  Layers,
  Settings,
  Sparkles,
  LogOut,
  Languages,
  Moon,
  type LucideIcon,
} from 'lucide-react';

interface NavEntry {
  href: string;
  translationKey: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavEntry[] = [
  { href: '/', translationKey: 'nav.home', icon: Home },
  { href: '/tasks', translationKey: 'nav.tasks', icon: CheckSquare },
  { href: '/goals', translationKey: 'nav.goals', icon: Target },
  { href: '/habits', translationKey: 'nav.habits', icon: Flame },
  { href: '/projects', translationKey: 'nav.projects', icon: Folder },
  { href: '/finances', translationKey: 'nav.finances', icon: Wallet },
  { href: '/notes', translationKey: 'nav.notes', icon: FileText },
  { href: '/review', translationKey: 'nav.review', icon: BarChart3 },
  { href: '/inbox', translationKey: 'connected.nav.inbox', icon: Inbox },
  { href: '/areas', translationKey: 'connected.nav.areas', icon: Layers },
  { href: '/calendar', translationKey: 'connected.nav.calendar', icon: CalendarDays },
  { href: '/organize', translationKey: 'connected.nav.organize', icon: Sparkles },
];

const SETTINGS_ITEM: NavEntry = { href: '/settings', translationKey: 'nav.settings', icon: Settings };

interface WeekDay {
  date: string;
  dayOfWeek: number;
  openCount: number;
  isToday: boolean;
}

/**
 * The navigation column: the wordmark, the app's sections, then the one honest
 * sentence about the week — how it compares with the one before it, drawn over
 * seven bars of what is actually left to do. When there is nothing to compare,
 * the card prints «—» instead of inventing a percentage.
 */
export function Sidebar({ isOpen, onClose }: { isOpen?: boolean; onClose?: () => void }) {
  const pathname = usePathname();
  const { t, locale, setLocale } = useTranslation();
  const { logout, updatePreferences } = useAuth();
  const { theme, setTheme, resolvedTheme } = useTheme();

  const [week, setWeek] = useState<{
    days: WeekDay[];
    doneThisWeek: number;
    doneLastWeek: number | null;
    deltaPercentage: number | null;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    fetch('/api/home/dashboard', {
      headers: { 'x-client-timezone': timeZone },
      credentials: 'include',
      cache: 'no-store',
    })
      .then((response) => response.json())
      .then((body) => {
        if (!active || !body?.success) return;
        setWeek(body.data.week ?? null);
      })
      .catch(() => {
        // The column keeps its navigation when the week cannot be read.
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const [inboxCount, setInboxCount] = useState(0);
  useEffect(() => {
    let active = true;
    fetch('/api/inbox', { credentials: 'include', cache: 'no-store' })
      .then((response) => response.json())
      .then((body) => {
        if (active && body?.success) setInboxCount(body.data.count ?? 0);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    onClose?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname?.startsWith(`${href}/`);

  const delta = week?.deltaPercentage ?? null;
  // A percentage off a two-task baseline is noise dressed as a verdict: it
  // printed a red -100% every Monday morning. Under three completed tasks in
  // the comparable span the figure shows the two counts instead, and nothing
  // turns red for a sample that small.
  const smallSample =
    week !== null && week.doneLastWeek !== null && week.doneLastWeek > 0 && week.doneLastWeek < 3;
  const behind = delta !== null && delta < 0 && !smallSample;
  const maxOpen = week ? Math.max(1, ...week.days.map((day) => day.openCount)) : 1;

  return (
    <>
      {isOpen && <div className="app-sidebar-backdrop" onClick={onClose} aria-hidden="true" />}

      <aside
        className="app-sidebar"
        data-open={isOpen ? 'true' : 'false'}
        aria-label={t('common.navigation')}
      >
        <Link href="/" className="app-sidebar-brand" onClick={onClose}>
          <span className="home-brand-mark">
            <BrandMark size={36} dark={resolvedTheme === 'DARK'} />
          </span>
          <span className="home-brand-name">LifeOS</span>
        </Link>

        <nav className="app-sidebar-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const badge = item.href === '/inbox' && inboxCount > 0 ? inboxCount : null;
            return (
              <span key={item.href} className="cx-nav-item-wrap">
                <NavItem
                  href={item.href}
                  onClick={onClose}
                  active={isActive(item.href)}
                  icon={<Icon size={18} strokeWidth={1.8} aria-hidden="true" />}
                >
                  {t(item.translationKey)}
                </NavItem>
                {badge !== null ? (
                  <span className="cx-nav-badge" aria-label={t('connected.inbox.count', { count: badge })}>
                    {badge}
                  </span>
                ) : null}
              </span>
            );
          })}
        </nav>

        <div className="app-sidebar-divider" role="presentation" />

        <nav className="app-sidebar-nav">
          <NavItem
            href={SETTINGS_ITEM.href}
            onClick={onClose}
            active={isActive(SETTINGS_ITEM.href)}
            icon={<SETTINGS_ITEM.icon size={18} strokeWidth={1.8} aria-hidden="true" />}
          >
            {t(SETTINGS_ITEM.translationKey)}
          </NavItem>
        </nav>

        <div className="home-sidebar-foot">
          <span className="home-sidebar-foot-bars" aria-hidden="true">
            <svg width="34" height="26" viewBox="0 0 34 26" fill="none">
              {(week?.days ?? []).slice(0, 5).map((day, index) => {
                const height = 6 + (day.openCount / maxOpen) * 16;
                return (
                  <rect
                    key={day.date}
                    x={index * 7}
                    y={24 - height}
                    width="4"
                    height={height}
                    rx="2"
                    fill={day.isToday ? 'var(--home-accent)' : 'var(--home-ring-track)'}
                  />
                );
              })}
            </svg>
          </span>
          <span className="home-sidebar-foot-title">
            {/* On a tiny sample the counts are shown and no verdict is given:
                a green «on track» over a fall to zero is worse than the red
                number it replaced. */}
            {smallSample ? null : behind ? t('homeDash.behindLastWeek') : t('homeDash.onTrack')}
          </span>
          <span
            className={`home-sidebar-foot-value${behind ? ' home-sidebar-foot-value--behind' : ''}${
              smallSample ? ' home-sidebar-foot-value--neutral' : ''
            }`}
          >
            {delta === null ? (
              '—'
            ) : smallSample ? (
              <>
                <bdi>{week.doneLastWeek}</bdi>
                {' ← '}
                <bdi>{week.doneThisWeek}</bdi>
              </>
            ) : (
              `${delta > 0 ? '+' : ''}${delta}%`
            )}
          </span>
          <span className="home-sidebar-foot-sub">{t('homeDash.vsLastWeek')}</span>
        </div>

        <div className="home-sidebar-theme">
          <span className="home-sidebar-theme-label">
            <Moon size={15} strokeWidth={1.8} aria-hidden="true" />
            {t('homeDash.darkMode')}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={theme === 'DARK'}
            aria-label={t('homeDash.darkMode')}
            className="home-switch"
            onClick={() => {
              const next = theme === 'DARK' ? 'LIGHT' : 'DARK';
              setTheme(next);
              void updatePreferences({ theme: next }).catch(() => {
                // The choice still holds for this session.
              });
            }}
          >
            <span className="home-switch-knob" aria-hidden="true" />
          </button>
        </div>

        <section className="home-sidebar-photo" aria-label={t('homeDash.smallStepsTitle')}>
          <img src="/home/hero-mobile.png" alt="" aria-hidden="true" />
          <div className="home-sidebar-photo-body">
            <b>{t('homeDash.smallStepsTitle')}</b>
            <span>{t('homeDash.smallStepsSub')}</span>
          </div>
        </section>

        <div className="home-sidebar-actions">
          <button
            type="button"
            className="home-sidebar-action"
            onClick={() => {
              const nextLocale = locale === 'en' ? 'ar' : 'en';
              setLocale(nextLocale);
              void updatePreferences({ locale: nextLocale }).catch(() => {
                // The choice still holds for this session.
              });
            }}
          >
            <Languages size={15} strokeWidth={1.8} aria-hidden="true" />
            {t('homeDash.languageToggle')}
          </button>
          <button type="button" className="home-sidebar-action" onClick={logout}>
            <LogOut size={15} strokeWidth={1.8} aria-hidden="true" />
            {t('nav.logout')}
          </button>
        </div>
      </aside>
    </>
  );
}
