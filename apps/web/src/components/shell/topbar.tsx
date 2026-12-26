'use client';

import React from 'react';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { useAuth } from '@/lib/auth/auth-context';
import { Menu, Sun, Moon, Monitor, Sparkles } from 'lucide-react';
import Link from 'next/link';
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
 * edge, in this order — the appearance switch and the person. In Arabic the
 * whole bar mirrors, so the cluster reads the same way from the other side.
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
        <Link href="/#smart-capture" className="ui-icon-button" aria-label={t('connected.capture.openCapture')} title={t('connected.capture.openCapture')}>
          <Sparkles size={18} strokeWidth={1.8} aria-hidden="true" />
        </Link>
        <IconButton label={t('theme.light')} onClick={cycleTheme}>
          <ThemeIcon size={18} strokeWidth={1.8} aria-hidden="true" />
        </IconButton>
        <Avatar name={userName} email={userEmail} />
      </div>
    </header>
  );
}
