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
import { Button, Card, EmptyState } from '@/components/design';

/** Screens whose list carries its own search field. */
const SCOPED_SEARCH_ROUTES = ['/tasks', '/notes'];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { t } = useTranslation();
  const { user, isLoading, sessionError, refreshUser } = useAuth();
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
  // The browser is the only thing that knows the connection is down, and it
  // says so on an event: the offline state retries itself when it comes back
  // rather than waiting for a tap.
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    // The flag exists to keep the first paint identical on both sides: the tab
    // bar's labels come from the stored locale, which the server cannot know.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one mount flag, not a render loop
    setIsMounted(true);
  }, []);

  useEffect(() => {
    const sync = () => setIsOnline(navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  useEffect(() => {
    // Back online: ask again instead of leaving a stale failure on screen.
    if (!isOnline || sessionError !== 'unreachable') return;
    void refreshUser();
  }, [isOnline, sessionError, refreshUser]);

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
    if (!isLoading && !user && sessionError === 'unauthorized') {
      router.replace('/login');
    }
  }, [isLoading, user, sessionError, router]);

  // A failed load is a fact about the request, not about the person's data.
  // The shell renders either way: losing the nav to one failed call turns a
  // retryable screen into a dead end. Only the region reports the failure, and
  // the retry lives in that region.
  const offline = !isOnline;
  const region: React.ReactNode =
    sessionError === 'unreachable' || (isLoading && gateTimedOut) ? (
      <Card role="alert">
        <EmptyState
          title={offline ? t('common.offline') : t('common.error')}
          description={offline ? t('common.offlineBody') : t('common.unexpectedError')}
          action={
            <Button
              variant="primary"
              onClick={() => {
                void refreshUser();
              }}
            >
              {t('common.retry')}
            </Button>
          }
        />
      </Card>
    ) : isLoading || !user ? (
      <div className="app-region-loading" role="status" aria-live="polite">
        <div className="app-region-spinner" aria-hidden="true" />
        <span className="sr-only">{t('common.loadingRegion')}</span>
      </div>
    ) : null;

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
          <div className="app-content-inner">{region ?? children}</div>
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
          {/* The same hub the phone's fourth tab opens, so the bar reads the
              same on both platforms and the label is what it says. */}
          <Link href="/more" aria-current={pathname === '/more' ? 'page' : undefined}>
            <LayoutGrid size={19} strokeWidth={1.8} aria-hidden="true" />
            {t('nav.more')}
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
