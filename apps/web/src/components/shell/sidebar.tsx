'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';

interface NavItem {
  href: string;
  translationKey: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', translationKey: 'nav.home', icon: '􀎞' },
  { href: '/tasks', translationKey: 'nav.tasks', icon: '􀃳' },
  { href: '/projects', translationKey: 'nav.projects', icon: '􀈕' },
  { href: '/goals', translationKey: 'nav.goals', icon: '􀑉' },
  { href: '/habits', translationKey: 'nav.habits', icon: '􀍢' },
  { href: '/finances', translationKey: 'nav.finances', icon: '􀍠' },
  { href: '/notes', translationKey: 'nav.notes', icon: '􀉊' },
  { href: '/settings', translationKey: 'nav.settings', icon: '􀍟' },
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
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            padding: '0 var(--space-3)',
            marginBottom: 'var(--space-8)',
          }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: 'var(--radius-md)',
              background: 'linear-gradient(135deg, #0A84FF 0%, #0066CC 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF',
              fontWeight: 'var(--font-weight-bold)',
              fontSize: '1rem',
              boxShadow: '0 2px 8px rgba(10, 132, 255, 0.3)',
            }}
          >
            L
          </div>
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
        </div>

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
                <span
                  style={{
                    fontSize: '1.1rem',
                    width: '24px',
                    textAlign: 'center',
                    lineHeight: 1,
                  }}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span>{t(item.translationKey)}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
