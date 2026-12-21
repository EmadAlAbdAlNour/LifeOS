'use client';

// Life OS — Dashboard error boundary
// Standards: NFR-ERR-001, AGENTS.md §6.1
//
// If a screen gets a payload shape it does not expect, the user sees a way out
// instead of the framework's "This page couldn't load". The route is kept so a
// retry re-renders the same screen.

import React from 'react';
import { useTranslation } from '@/lib/i18n';
import { Button, Card, EmptyState } from '@/components/design';
import { useOnlineStatus } from '@/lib/browser-store';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();
  // A dropped connection is not a failed load: the words say which one it is.
  // Read through the browser store so the server's render is not contradicted.
  const offline = !useOnlineStatus();

  return (
    <div className="ui-page" role="alert">
      <Card>
        <EmptyState
          title={offline ? t('common.offline') : t('common.error')}
          description={offline ? t('common.offlineBody') : t('common.unexpectedError')}
          action={<Button onClick={reset}>{t('common.retry')}</Button>}
        />
        {error?.digest ? <p className="ui-page-sub">{error.digest}</p> : null}
      </Card>
    </div>
  );
}
