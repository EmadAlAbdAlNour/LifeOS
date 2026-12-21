'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, CheckSquare, Flame, LayoutGrid } from 'lucide-react';
import { Sidebar } from '@/components/shell/sidebar';
import { Topbar } from '@/components/shell/topbar';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/auth-context';

/** Screens whose list carries its own search field. */
const SCOPED_SEARCH_ROUTES = ['/tasks', '/notes'];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { t } = useTranslation();
  const { user, isLoading, sessionError } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // A session check that never settles must not look like a slow page. The API
  // client bounds every request, and this is the second net: if the gate is
  // still unresolved after ten seconds the user gets a message and a way out
  // rather than an endless spinner.
  const [gateTimedOut, setGateTimedOut] = useState(false);
  // The tab bar's labels come from the stored locale, which the server cannot
  // know; drawing it only after mount keeps the first paint identical on both
  // sides instead of regenerating the tree.
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    // The flag exists to keep the first paint identical on both sides: the tab
    // bar's labels come from the stored locale, which the server cannot know.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one mount flag, not a render loop
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isLoading) return;
    const timer = setTimeout(() => setGateTimedOut(true), 10000);
    return () => clearTimeout(timer);
  }, [isLoading]);

  // A resolved session clears the timeout flag on the way out of the gate,
  // which is a state change during render rather than in an effect.
  if (!isLoading && gateTimedOut) {
    setGateTimedOut(false);
  }

  useEffect(() => {
    // Only a server that answered "no" sends the user to sign in; an
    // unreachable server leaves the screen on its error state instead.
    if (!isLoading && !user && sessionError !== 'unreachable') {
      router.replace('/login');
    }
  }, [isLoading, user, sessionError, router]);

  // A server that cannot be reached is not a signed-out user. Without this
  // distinction the gate and the sign-in screen bounce off each other for as
  // long as the network is down, and the user sees a spinner the whole time.
  if (sessionError === 'unreachable' || (isLoading && gateTimedOut)) {
    return (
      <div
        style={{
          display: 'flex',
          minHeight: '100vh',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--color-bg-canvas)',
          color: 'var(--color-text-secondary)',
        }}
      >
        <div style={{ textAlign: 'center', maxWidth: '320px' }} role="alert">
          <p style={{ margin: '0 0 var(--space-2)', fontSize: 'var(--font-size-base)', color: 'var(--color-text-primary)' }}>
            {t('common.error')}
          </p>
          <p style={{ margin: '0 0 var(--space-4)', fontSize: 'var(--font-size-sm)' }}>
            {t('common.unexpectedError')}
          </p>
          <button
            type="button"
            className="lifeos-btn"
            onClick={() => window.location.reload()}
          >
            {t('common.retry')}
          </button>
        </div>
      </div>
    );
  }

  if (isLoading || !user) {
    return (
      <div
        style={{
          display: 'flex',
          minHeight: '100vh',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--color-bg-canvas)',
          color: 'var(--color-text-secondary)',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              margin: '0 auto var(--space-4)',
              border: '3px solid var(--color-border-subtle)',
              borderTopColor: 'var(--color-action-primary)',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
            }}
          />
          {/* No translated text here: the server cannot know the stored
              locale, and a label that differs between server and client is a
              hydration mismatch, not a loading state. */}
          <span className="sr-only">Life OS</span>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Skip link for keyboard accessibility */}
      <a href="#main-content" className="app-skip-link">
        {t('common.skipToContent')}
      </a>

      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="app-main" data-over-hero={pathname === '/' ? 'true' : undefined}>
        <Topbar
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          userEmail={user?.email}
          userName={user?.name ?? undefined}
          hideSearch={SCOPED_SEARCH_ROUTES.includes(pathname)}
        />

        <main id="main-content" tabIndex={-1} className="app-content">
          <div className="app-content-inner">{children}</div>
        </main>
      </div>

      {/* On a phone the four sections a person moves between sit at the thumb,
          not behind a drawer. */}
      {isMounted ? (
        <nav className="home-bottom-nav" aria-label={t('common.navigation')}>
          <Link href="/" aria-current={pathname === '/' ? 'page' : undefined}>
            <Home size={19} strokeWidth={1.8} aria-hidden="true" />
            {t('nav.home')}
          </Link>
          <Link href="/tasks" aria-current={pathname === '/tasks' ? 'page' : undefined}>
            <CheckSquare size={19} strokeWidth={1.8} aria-hidden="true" />
            {t('nav.tasks')}
          </Link>
          <Link href="/habits" aria-current={pathname === '/habits' ? 'page' : undefined}>
            <Flame size={19} strokeWidth={1.8} aria-hidden="true" />
            {t('nav.habits')}
          </Link>
          {/* The item says where it goes: «المزيد» sent the reader to the
              settings screen, which is not the same promise. */}
          <Link href="/settings" aria-current={pathname === '/settings' ? 'page' : undefined}>
            <LayoutGrid size={19} strokeWidth={1.8} aria-hidden="true" />
            {t('nav.settings')}
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
