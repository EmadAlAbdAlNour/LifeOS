'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { useAuth } from '@/lib/auth/auth-context';
import { Menu, Sun, Moon, Monitor, Plus, CheckSquare, Flame, Wallet, StickyNote, Folder, Target } from 'lucide-react';
import { Avatar, IconButton } from '@/components/design';
import { GlobalSearch } from './global-search';

interface TopbarProps {
  onToggleSidebar?: () => void;
  userEmail?: string;
  /** The person's own name: the avatar carries its first letter. */
  userName?: string;
  /**
   * A screen with its own scoped search hides this one, so the page never
   * shows two search fields that look alike but do different things.
   */
  hideSearch?: boolean;
}

/**
 * The header: one search field on the leading edge, then — on the trailing
 * edge, in this order — the appearance switch, what is waiting, and the
 * person. The order is the reference's and does not change; in Arabic the whole
 * bar mirrors, so the cluster reads the same way from the other side.
 *
 * Language and sign-out live in the navigation column, which is where a person
 * looks for settings that apply to the whole app.
 */
export function Topbar({ onToggleSidebar, userEmail, userName, hideSearch = false }: TopbarProps) {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const { updatePreferences } = useAuth();

  const persistPreferences = async (preferences: { theme?: 'LIGHT' | 'DARK' | 'SYSTEM' }) => {
    try {
      await updatePreferences(preferences);
    } catch {
      // Keep the local preference for this session.
    }
  };

  const cycleTheme = () => {
    const nextTheme = theme === 'LIGHT' ? 'DARK' : theme === 'DARK' ? 'SYSTEM' : 'LIGHT';
    setTheme(nextTheme);
    void persistPreferences({ theme: nextTheme });
  };

  const ThemeIcon = theme === 'LIGHT' ? Sun : theme === 'DARK' ? Moon : Monitor;

  return (
    <header className="app-topbar">
      {onToggleSidebar ? (
        <IconButton label={t('common.navigation')} onClick={onToggleSidebar} className="app-topbar-menu">
          <Menu size={19} strokeWidth={1.8} aria-hidden="true" />
        </IconButton>
      ) : null}

      {hideSearch ? (
        <div className="app-topbar-spacer" />
      ) : (
        <>
          <div className="app-topbar-search">
            <GlobalSearch />
          </div>

          <div className="app-topbar-spacer" />
        </>
      )}

      <div className="app-topbar-actions">
        <details className="relative">
          <summary aria-label={t('quickCapture.title')} title={t('quickCapture.title')} className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)]">
            <Plus size={19} strokeWidth={1.9} aria-hidden="true" />
          </summary>
          <div className="absolute end-0 top-12 z-50 grid min-w-56 gap-1 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-2 shadow-xl">
            <Link className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm hover:bg-[var(--color-bg-elevated)]" href="/tasks?quickAdd=task"><CheckSquare size={16}/>{t('quickCapture.task')}</Link>
            <Link className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm hover:bg-[var(--color-bg-elevated)]" href="/habits?quickCheckIn=1"><Flame size={16}/>{t('quickCapture.habit')}</Link>
            <Link className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm hover:bg-[var(--color-bg-elevated)]" href="/finances?quickAdd=expense"><Wallet size={16}/>{t('quickCapture.expense')}</Link>
            <Link className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm hover:bg-[var(--color-bg-elevated)]" href="/notes/new"><StickyNote size={16}/>{t('quickCapture.note')}</Link>
            <Link className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm hover:bg-[var(--color-bg-elevated)]" href="/projects?quickAdd=project"><Folder size={16}/>{t('quickCapture.project')}</Link>
            <Link className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm hover:bg-[var(--color-bg-elevated)]" href="/goals?quickAdd=goal"><Target size={16}/>{t('quickCapture.goal')}</Link>
          </div>
        </details>
        <IconButton label={t('theme.light')} onClick={cycleTheme}>
          <ThemeIcon size={18} strokeWidth={1.8} aria-hidden="true" />
        </IconButton>
        <Avatar name={userName} email={userEmail} />
      </div>
    </header>
  );
}
