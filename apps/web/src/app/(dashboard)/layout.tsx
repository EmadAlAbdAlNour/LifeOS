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
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [isLoading, user, router]);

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
