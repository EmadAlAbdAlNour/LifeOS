'use client';

// Life OS — Dashboard error boundary
// Standards: NFR-ERR-001, AGENTS.md §6.1
//
// If a screen gets a payload shape it does not expect, the user sees a way out
// instead of the framework's "This page couldn't load". The route is kept so a
// retry re-renders the same screen.

import React from 'react';
import { useTranslation } from '@/lib/i18n';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="receipt-page">
      <div className="receipt-page-inner" role="alert">
        <h1 className="receipt-count-line">{t('common.error')}</h1>
        <p className="receipt-count-sub">{t('common.unexpectedError')}</p>
        <button type="button" className="receipt-primary-link" onClick={reset} style={{ width: '100%', border: 0 }}>
          {t('common.retry')}
        </button>
        {error?.digest ? (
          <p className="receipt-count-sub" style={{ marginTop: 'var(--space-3)' }}>
            {error.digest}
          </p>
        ) : null}
      </div>
    </div>
  );
}
