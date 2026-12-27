'use client';

// Life OS — Detail page shell shared by task/project/goal/habit details.

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { Button, Card, EmptyState, Page, PageHead } from '@/components/design';
import { AreaBadge } from './shared';
import type { AreaSummary } from '@/lib/connected';

export function DetailLoading() {
  const { t } = useTranslation();
  return (
    <Page>
      <Card>
        <EmptyState title={t('connected.common.loading')} />
      </Card>
    </Page>
  );
}

export function DetailError({ message, backHref, onRetry }: { message: string; backHref: string; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <Page>
      <Card role="alert">
        <EmptyState
          title={t('connected.detail.error')}
          description={message}
          action={
            <span className="cx-detail-actions">
              <Button onClick={onRetry}>{t('connected.common.retry')}</Button>
              <Button variant="ghost" href={backHref}>
                {t('connected.detail.back')}
              </Button>
            </span>
          }
        />
      </Card>
    </Page>
  );
}

export function DetailHeader({
  backHref,
  backLabel,
  title,
  subtitle,
  icon,
  tone = 'accent',
  area,
  actions,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  tone?: 'accent' | 'success' | 'warning' | 'teal' | 'purple' | 'danger';
  area?: AreaSummary | null;
  actions?: React.ReactNode;
}) {
  return (
    <>
      <p>
        <Link className="ui-card-link" href={backHref}>
          <ArrowLeft className="ui-arrow" size={14} aria-hidden="true" /> {backLabel}
        </Link>
      </p>
      <PageHead title={title} subtitle={subtitle} icon={icon} tone={tone}>
        <span className="cx-detail-actions">
          <AreaBadge area={area} />
          {actions}
        </span>
      </PageHead>
    </>
  );
}

export function KvGrid({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  const shown = items.filter((item) => item.value !== null && item.value !== undefined && item.value !== '');
  if (shown.length === 0) return null;
  return (
    <div className="cx-detail-grid">
      {shown.map((item) => (
        <div key={item.label} className="cx-kv">
          <span className="cx-kv-label">{item.label}</span>
          <span className="cx-kv-value">{item.value}</span>
        </div>
      ))}
    </div>
  );
}
