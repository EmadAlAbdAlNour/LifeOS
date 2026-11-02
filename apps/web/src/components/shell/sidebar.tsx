'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import {
  Home,
  CheckSquare,
  FolderKanban,
  Target,
  Repeat,
  Wallet,
  FileText,
  Settings,
  type LucideIcon,
} from 'lucide-react';

interface NavItem {
  href: string;
  translationKey: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', translationKey: 'nav.home', icon: Home },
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
  const { t } = useTranslation();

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
          className="md:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        style={{
          width: '260px',
          height: '100vh',
          position: 'sticky',
          top: 0,
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: 'var(--color-bg-surface)',
          borderInlineEnd: '1px solid var(--color-border-subtle)',
          padding: 'var(--space-6) var(--space-4)',
          zIndex: 'var(--z-drawer, 95)',
          overflowY: 'auto',
          flexShrink: 0,
        }}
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
      </aside>
    </>
  );
}
