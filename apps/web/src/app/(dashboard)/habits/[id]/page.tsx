'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Flame } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { enumLabel, HABIT_FREQUENCY_KEYS, TIME_OF_DAY_KEYS } from '@/lib/i18n/enums';
import { Button, Card, CardHead, CardTitle, Field, Page } from '@/components/design';
import { useToast } from '@/components/ui/toast';
import { connectedApi, type HabitX } from '@/lib/connected';
import { EntityPicker } from '@/components/connected/entity-picker';
import { RelatedItems, useRelated } from '@/components/connected/related-items';
import { DetailError, DetailHeader, DetailLoading, KvGrid } from '@/components/connected/detail-shell';

export default function HabitDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { t, locale } = useTranslation();
  const { showToast } = useToast();
  const [habit, setHabit] = useState<HabitX | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const related = useRelated('habit', id);

  const load = useCallback(() => {
    setLoading(true);
    apiClient.habits
      .get(id)
      .then((row) => {
        setHabit(row as HabitX);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : t('connected.detail.notFound')))
      .finally(() => setLoading(false));
  }, [id, t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  if (loading && !habit) return <DetailLoading />;
  if (!habit) return <DetailError message={error ?? t('connected.detail.notFound')} backHref="/habits" onRetry={load} />;

  const fail = (err: unknown) =>
    showToast({ type: 'error', title: t('common.error'), message: err instanceof Error ? err.message : undefined });
  const patch = (body: Record<string, unknown>) =>
    void connectedApi.patchEntity('habit', id, body).then(() => { load(); related.reload(); }).catch(fail);

  const groupItem = (key: string) => related.data?.groups.find((g) => g.key === key)?.items[0];
  const goalName = habit.goal?.title ?? groupItem('goal')?.title ?? null;
  const replacementName = habit.replacementHabit?.title ?? groupItem('replacement')?.title ?? null;

  return (
    <Page>
      <DetailHeader
        backHref="/habits"
        backLabel={t('nav.habits')}
        title={habit.title}
        subtitle={habit.desiredOutcome ?? undefined}
        icon={<Flame size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="success"
        area={habit.area}
        actions={
          <Button variant="ghost" href={`/habits?edit=${id}`}>
            {t('connected.detail.edit')}
          </Button>
        }
      />

      <Card label={t('connected.detail.keyFields')}>
        <CardHead>
          <CardTitle>{t('connected.detail.keyFields')}</CardTitle>
        </CardHead>
        <KvGrid
          items={[
            { label: t('connected.detail.type'), value: t(habit.type === 'UNWANTED' ? 'habits.unwanted' : 'habits.positive') },
            {
              label: t('connected.detail.frequency'),
              value: habit.schedule ? enumLabel(t, habit.schedule.frequency, HABIT_FREQUENCY_KEYS) : null,
            },
            {
              label: t('habits.preferredTime'),
              value: habit.schedule?.preferredTimeOfDay
                ? enumLabel(t, habit.schedule.preferredTimeOfDay, TIME_OF_DAY_KEYS)
                : null,
            },
            {
              label: t('connected.detail.progress'),
              value: habit.trends ? `${Math.round(habit.trends.consistency30Days)}%` : null,
            },
            { label: t('connected.detail.goal'), value: goalName ? <bdi>{goalName}</bdi> : null },
            { label: t('connected.detail.replacement'), value: replacementName ? <bdi>{replacementName}</bdi> : null },
            { label: t('connected.detail.desiredOutcome'), value: habit.desiredOutcome ?? null },
            { label: t('connected.detail.cues'), value: habit.cues ?? null },
            { label: t('connected.detail.consequences'), value: habit.consequences ?? null },
            { label: t('connected.detail.created'), value: formatDate(habit.createdAt, locale) },
          ]}
        />
        <div className="ui-form-grid" style={{ marginTop: 14 }}>
          <Field label={t('connected.area.label')}>
            <EntityPicker
              type="area"
              value={habit.areaId ?? null}
              valueLabel={habit.area?.name ?? null}
              label={t('connected.area.label')}
              onChange={(areaId) => patch({ areaId })}
            />
          </Field>
          <Field label={t('connected.detail.goal')}>
            <EntityPicker
              type="goal"
              value={habit.goalId ?? null}
              valueLabel={goalName}
              label={t('connected.detail.goal')}
              onChange={(goalId) => patch({ goalId })}
            />
          </Field>
          <Field label={t('connected.detail.replacement')}>
            <EntityPicker
              type="habit"
              value={habit.replacementHabitId ?? null}
              valueLabel={replacementName}
              label={t('connected.detail.replacement')}
              excludeId={id}
              onChange={(replacementHabitId) => patch({ replacementHabitId })}
            />
          </Field>
        </div>
      </Card>

      <RelatedItems entityType="habit" entityId={id} data={related.data} onChanged={() => { load(); related.reload(); }} />
    </Page>
  );
}
