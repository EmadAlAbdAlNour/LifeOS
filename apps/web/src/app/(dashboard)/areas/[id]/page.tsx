'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import { Button, Card, CardHead, CardTitle, EmptyLine, List, Page, Row } from '@/components/design';
import { areaTileClass, connectedApi, entityHref, type AreaOverview, type RelatedItem } from '@/lib/connected';
import { AreaIcon } from '@/components/connected/shared';
import { DetailError, DetailHeader, DetailLoading, KvGrid } from '@/components/connected/detail-shell';

export default function AreaOverviewPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const { t } = useTranslation();
  const [data, setData] = useState<AreaOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    connectedApi.areas
      .overview(id)
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : t('connected.detail.notFound')))
      .finally(() => setLoading(false));
  }, [id, t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  if (loading && !data) return <DetailLoading />;
  if (!data) return <DetailError message={error ?? t('connected.detail.notFound')} backHref="/areas" onRetry={load} />;

  const section = (title: string, items: RelatedItem[]) => (
    <Card label={title}>
      <CardHead>
        <CardTitle>{title} · {items.length}</CardTitle>
      </CardHead>
      {items.length === 0 ? (
        <EmptyLine>{t('connected.area.emptySection')}</EmptyLine>
      ) : (
        <List>
          {items.map((item) => (
            <Row
              key={`${item.type}-${item.id}`}
              title={item.title}
              meta={
                <>
                  {item.context ? <span><bdi>{item.context}</bdi></span> : null}
                  {item.meta ? <span><bdi>{item.meta}</bdi></span> : null}
                </>
              }
              onOpen={() => router.push(entityHref(item.type, item.id))}
            />
          ))}
        </List>
      )}
    </Card>
  );

  return (
    <Page>
      <DetailHeader
        backHref="/areas"
        backLabel={t('connected.area.back')}
        title={data.area.name}
        subtitle={t('connected.area.overview')}
        icon={
          <span className={areaTileClass(data.area.colorTag)} aria-hidden="true">
            <AreaIcon iconTag={data.area.iconTag} size={18} />
          </span>
        }
        tone="teal"
        actions={
          <Button variant="ghost" href="/areas">
            {t('connected.area.manage')}
          </Button>
        }
      />
      <Card label={t('connected.area.overview')}>
        <KvGrid
          items={[
            { label: t('nav.tasks'), value: data.counts.tasks },
            { label: t('nav.projects'), value: data.counts.projects },
            { label: t('nav.goals'), value: data.counts.goals },
            { label: t('nav.habits'), value: data.counts.habits },
            { label: t('nav.notes'), value: data.counts.notes },
          ]}
        />
      </Card>
      {section(t('connected.area.todayTasks'), data.todayTasks)}
      {section(t('connected.area.activeProjects'), data.activeProjects)}
      {section(t('connected.area.activeGoals'), data.activeGoals)}
      {section(t('connected.area.habits'), data.habits)}
      {section(t('connected.area.recentNotes'), data.recentNotes)}
    </Page>
  );
}
