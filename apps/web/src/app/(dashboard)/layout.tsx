'use client';

import React, { useState } from 'react';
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
  const { user, logout } = useAuth();

  return (
    <div
      style={{
        display: 'flex',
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
        <Topbar
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          userEmail={user?.email}
          onLogout={logout}
        />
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
  );
}
