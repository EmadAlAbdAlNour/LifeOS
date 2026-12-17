'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/shell/sidebar';
import { Topbar } from '@/components/shell/topbar';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/auth-context';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { t } = useTranslation();
  const { user, isLoading, sessionError, logout } = useAuth();
  const router = useRouter();

  // A session check that never settles must not look like a slow page. The API
  // client bounds every request, and this is the second net: if the gate is
  // still unresolved after ten seconds the user gets a message and a way out
  // rather than an endless spinner.
  const [gateTimedOut, setGateTimedOut] = useState(false);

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
          <p style={{ margin: 0, fontSize: 'var(--font-size-sm)' }}>
            {t('common.loading') || 'Loading Life OS...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-canvas)',
      }}
    >
      {/* Skip link for keyboard accessibility */}
      <a
        href="#main-content"
        style={{
          position: 'absolute',
          transform: 'translateY(-100%)',
          transition: 'transform var(--motion-duration-fast) var(--motion-ease-out)',
          backgroundColor: 'var(--color-accent-primary)',
          color: '#FFFFFF',
          padding: 'var(--space-2) var(--space-4)',
          borderRadius: 'var(--radius-md)',
          zIndex: 9999,
          fontWeight: 'var(--font-weight-medium)',
        }}
        onFocus={(e) => {
          e.currentTarget.style.transform = 'translateY(0)';
        }}
        onBlur={(e) => {
          e.currentTarget.style.transform = 'translateY(-100%)';
        }}
      >
        {t('common.skipToContent')}
      </a>

      {/* One frame: the header spans the width, the sidebar sits under it. */}
      <Topbar
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        userEmail={user?.email}
        onLogout={logout}
      />

      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        {/* Responsive Sidebar */}
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        {/* Main Content Area */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minWidth: 0,
            overflow: 'hidden',
          }}
        >
        <main
          id="main-content"
          tabIndex={-1}
          style={{
            flex: 1,
            padding: 'var(--space-8)',
            overflowY: 'auto',
            outline: 'none',
          }}
        >
          <div
            style={{
              maxWidth: '1200px',
              margin: '0 auto',
              width: '100%',
            }}
          >
            {children}
          </div>
        </main>
      </div>
      </div>
    </div>
  );
}
