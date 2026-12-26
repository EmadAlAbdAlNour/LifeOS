'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Target } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { enumLabel, GOAL_STATUS_KEYS, GOAL_VELOCITY_KEYS } from '@/lib/i18n/enums';
import { formatPercent } from '@/lib/i18n/format-duration';
import {
  Button,
  Card,
  CardHead,
  CardTitle,
  Check,
  EmptyLine,
  Field,
  List,
  Page,
  ProgressBar,
  Row,
  RowAction,
  Sheet,
  TextInput,
} from '@/components/design';
import { useToast } from '@/components/ui/toast';
import { connectedApi, entityHref, type GoalX } from '@/lib/connected';
import { EntityPicker } from '@/components/connected/entity-picker';
import { RelatedItems, useRelated } from '@/components/connected/related-items';
import { DetailError, DetailHeader, DetailLoading, KvGrid } from '@/components/connected/detail-shell';

type Milestone = GoalX['milestones'][number];

export default function GoalDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const { t, locale } = useTranslation();
  const { showToast } = useToast();
  const [goal, setGoal] = useState<GoalX | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [milestoneSheet, setMilestoneSheet] = useState<{ mode: 'add' } | { mode: 'edit'; milestone: Milestone } | null>(null);
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');
  const [milestoneValue, setMilestoneValue] = useState('');
  const related = useRelated('goal', id);

  const load = useCallback(() => {
    setLoading(true);
    apiClient.goals
      .get(id)
      .then((row) => {
        setGoal(row as GoalX);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : t('connected.detail.notFound')))
      .finally(() => setLoading(false));
  }, [id, t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  if (loading && !goal) return <DetailLoading />;
  if (!goal) return <DetailError message={error ?? t('connected.detail.notFound')} backHref="/goals" onRetry={load} />;

  const fail = (err: unknown) =>
    showToast({ type: 'error', title: t('common.error'), message: err instanceof Error ? err.message : undefined });

  const milestones = [...(goal.milestones ?? [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.targetDate ?? '').localeCompare(String(b.targetDate ?? ''))
  );
  const group = (key: string) => related.data?.groups.find((g) => g.key === key)?.items ?? [];

  const moveMilestone = async (index: number, delta: number) => {
    const other = milestones[index + delta];
    const current = milestones[index];
    if (!other || !current) return;
    try {
      await connectedApi.goalMilestone.update(id, current.id, { order: other.order ?? index + delta });
      await connectedApi.goalMilestone.update(id, other.id, { order: current.order ?? index });
      load();
    } catch (err) {
      fail(err);
    }
  };

  const saveMilestone = async () => {
    if (!milestoneSheet || !milestoneTitle.trim()) return;
    const input = {
      title: milestoneTitle.trim(),
      targetDate: milestoneDate || null,
      targetValue: milestoneValue.trim() === '' ? null : Number(milestoneValue),
    };
    try {
      if (milestoneSheet.mode === 'edit') {
        await connectedApi.goalMilestone.update(id, milestoneSheet.milestone.id, input);
      } else {
        await apiClient.goals.addMilestone(id, input);
      }
      setMilestoneSheet(null);
      load();
      related.reload();
    } catch (err) {
      fail(err);
    }
  };

  const roadmapSection = (titleKey: string, items: { id: string; title: string; meta?: string | null; href: string }[]) => (
    <div className="cx-related-group">
      <div className="cx-related-head">
        <span className="cx-related-title">{t(titleKey)} · {items.length}</span>
      </div>
      {items.length === 0 ? (
        <EmptyLine>{t('connected.area.emptySection')}</EmptyLine>
      ) : (
        <List>
          {items.map((item) => (
            <Row
              key={item.id}
              title={item.title}
              meta={item.meta ? <span><bdi>{item.meta}</bdi></span> : undefined}
              onOpen={() => router.push(item.href)}
            />
          ))}
        </List>
      )}
    </div>
  );

  return (
    <Page>
      <DetailHeader
        backHref="/goals"
        backLabel={t('nav.goals')}
        title={goal.title}
        subtitle={goal.description ?? undefined}
        icon={<Target size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="purple"
        area={goal.area}
        actions={
          <Button variant="ghost" href={`/goals?edit=${id}`}>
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
            { label: t('connected.detail.status'), value: enumLabel(t, goal.status, GOAL_STATUS_KEYS) },
            {
              label: t('connected.detail.progress'),
              value: goal.measurable === false ? '—' : formatPercent(goal.progressPercentage ?? 0, locale),
            },
            { label: t('connected.detail.targetDate'), value: goal.targetDate ? formatDate(goal.targetDate, locale) : null },
            {
              label: t('goals.velocity'),
              value: goal.velocityStatus ? enumLabel(t, goal.velocityStatus, GOAL_VELOCITY_KEYS) : null,
            },
            {
              label: t('goals.currentValue'),
              value:
                goal.currentValue != null
                  ? `${goal.currentValue}${goal.targetValue != null ? ` / ${goal.targetValue}` : ''}${goal.unit ? ` ${goal.unit}` : ''}`
                  : null,
            },
            { label: t('connected.detail.created'), value: formatDate(goal.createdAt, locale) },
          ]}
        />
        <div style={{ marginTop: 12 }}>
          <ProgressBar value={goal.progressPercentage ?? 0} tone="goals" />
        </div>
        <div style={{ marginTop: 14, maxWidth: 420 }}>
          <Field label={t('connected.area.label')}>
            <EntityPicker
              type="area"
              value={goal.areaId ?? null}
              valueLabel={goal.area?.name ?? null}
              label={t('connected.area.label')}
              onChange={(areaId) =>
                void connectedApi.patchEntity('goal', id, { areaId }).then(() => { load(); related.reload(); }).catch(fail)
              }
            />
          </Field>
        </div>
      </Card>

      <Card label={t('connected.detail.roadmap')}>
        <CardHead>
          <CardTitle>{t('connected.detail.roadmap')}</CardTitle>
          <Button
            variant="ghost"
            onClick={() => {
              setMilestoneTitle('');
              setMilestoneDate('');
              setMilestoneValue('');
              setMilestoneSheet({ mode: 'add' });
            }}
          >
            + {t('connected.detail.addMilestone')}
          </Button>
        </CardHead>

        <div className="cx-related-group">
          <div className="cx-related-head">
            <span className="cx-related-title">{t('connected.detail.milestones')} · {milestones.length}</span>
          </div>
          {milestones.length === 0 ? (
            <EmptyLine>{t('connected.area.emptySection')}</EmptyLine>
          ) : (
            <List>
              {milestones.map((milestone, index) => (
                <Row
                  key={milestone.id}
                  check={
                    <Check
                      checked={milestone.isCompleted}
                      label={milestone.title}
                      onChange={() =>
                        void connectedApi.goalMilestone
                          .update(id, milestone.id, { isCompleted: !milestone.isCompleted })
                          .then(load)
                          .catch(fail)
                      }
                    />
                  }
                  title={milestone.title}
                  done={milestone.isCompleted}
                  meta={
                    <>
                      {milestone.targetDate ? <span>{formatDate(milestone.targetDate, locale)}</span> : null}
                      {milestone.targetValue != null ? (
                        <span>
                          <bdi>{milestone.targetValue}{goal.unit ? ` ${goal.unit}` : ''}</bdi>
                        </span>
                      ) : null}
                    </>
                  }
                  actions={
                    <>
                      <RowAction onClick={() => void moveMilestone(index, -1)}>{t('connected.detail.moveUp')}</RowAction>
                      <RowAction onClick={() => void moveMilestone(index, 1)}>{t('connected.detail.moveDown')}</RowAction>
                      <RowAction
                        onClick={() => {
                          setMilestoneTitle(milestone.title);
                          setMilestoneDate(milestone.targetDate ? String(milestone.targetDate).slice(0, 10) : '');
                          setMilestoneValue(milestone.targetValue != null ? String(milestone.targetValue) : '');
                          setMilestoneSheet({ mode: 'edit', milestone });
                        }}
                      >
                        {t('connected.detail.editMilestone')}
                      </RowAction>
                      <RowAction
                        danger
                        onClick={() =>
                          void connectedApi.goalMilestone.remove(id, milestone.id).then(() => { load(); related.reload(); }).catch(fail)
                        }
                      >
                        {t('connected.detail.deleteMilestone')}
                      </RowAction>
                    </>
                  }
                />
              ))}
            </List>
          )}
        </div>

        {roadmapSection('connected.group.projects', group('projects').map((i) => ({ ...i, href: entityHref('project', i.id) })))}
        {roadmapSection(
          'connected.detail.linkedHabits',
          (goal.linkedHabits ?? []).length > 0
            ? (goal.linkedHabits ?? []).map((habit) => ({
                id: habit.id,
                title: habit.title,
                meta: habit.consistency30d != null ? t('connected.detail.consistency', { value: Math.round(habit.consistency30d) }) : null,
                href: entityHref('habit', habit.id),
              }))
            : group('habits').map((i) => ({ ...i, href: entityHref('habit', i.id) }))
        )}
        {roadmapSection('connected.detail.savings', group('savingsTargets').map((i) => ({ ...i, href: entityHref('savingsTarget', i.id) })))}
      </Card>

      <RelatedItems entityType="goal" entityId={id} data={related.data} onChanged={() => { load(); related.reload(); }} />

      <Sheet
        open={Boolean(milestoneSheet)}
        onClose={() => setMilestoneSheet(null)}
        title={milestoneSheet?.mode === 'edit' ? t('connected.detail.editMilestone') : t('connected.detail.addMilestone')}
        footer={
          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={() => setMilestoneSheet(null)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => void saveMilestone()}>{t('common.save')}</Button>
          </div>
        }
      >
        <form className="ui-form" onSubmit={(event) => { event.preventDefault(); void saveMilestone(); }}>
          <Field label={t('connected.detail.milestoneTitle')} htmlFor="goal-milestone-title">
            <TextInput id="goal-milestone-title" value={milestoneTitle} onChange={(e) => setMilestoneTitle(e.target.value)} required />
          </Field>
          <div className="ui-form-grid">
            <Field label={t('connected.detail.targetDate')} htmlFor="goal-milestone-date">
              <TextInput id="goal-milestone-date" type="date" value={milestoneDate} onChange={(e) => setMilestoneDate(e.target.value)} />
            </Field>
            <Field label={t('connected.detail.milestoneValue')} htmlFor="goal-milestone-value">
              <TextInput id="goal-milestone-value" type="number" value={milestoneValue} onChange={(e) => setMilestoneValue(e.target.value)} />
            </Field>
          </div>
        </form>
      </Sheet>
    </Page>
  );
}
