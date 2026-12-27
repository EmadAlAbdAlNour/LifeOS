'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { FolderKanban } from 'lucide-react';
import type { ProjectMilestone } from '@lifeos/contracts';
import { apiClient } from '@/lib/api';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { enumLabel, PROJECT_STATUS_KEYS } from '@/lib/i18n/enums';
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
import { connectedApi, entityHref, type ProjectX } from '@/lib/connected';
import { EntityPicker } from '@/components/connected/entity-picker';
import { RelatedItems, useRelated } from '@/components/connected/related-items';
import { DetailError, DetailHeader, DetailLoading, KvGrid } from '@/components/connected/detail-shell';

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const { t, locale } = useTranslation();
  const { showToast } = useToast();
  const [project, setProject] = useState<ProjectX | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingMilestone, setEditingMilestone] = useState<ProjectMilestone | null>(null);
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');
  const related = useRelated('project', id);

  const load = useCallback(() => {
    setLoading(true);
    apiClient.projects
      .get(id)
      .then((row) => {
        setProject(row as ProjectX);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : t('connected.detail.notFound')))
      .finally(() => setLoading(false));
  }, [id, t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  if (loading && !project) return <DetailLoading />;
  if (!project) return <DetailError message={error ?? t('connected.detail.notFound')} backHref="/projects" onRetry={load} />;

  const fail = (err: unknown) =>
    showToast({ type: 'error', title: t('common.error'), message: err instanceof Error ? err.message : undefined });

  const patch = async (body: Record<string, unknown>) => {
    try {
      await connectedApi.patchEntity('project', id, body);
      load();
      related.reload();
    } catch (err) {
      fail(err);
    }
  };

  const goalName =
    project.goal?.title ?? related.data?.groups.find((g) => g.key === 'goal')?.items[0]?.title ?? null;

  // Timeline: milestones and tasks together, by the date each carries.
  const taskItems = related.data?.groups.find((g) => g.key === 'tasks')?.items ?? [];
  const timeline = [
    ...(project.milestones ?? []).map((m) => ({
      key: `m-${m.id}`,
      date: m.targetDate ? String(m.targetDate).slice(0, 10) : '',
      title: m.title,
      kind: t('connected.entity.milestone'),
      done: m.isCompleted,
      href: null as string | null,
      milestone: m as ProjectMilestone | null,
    })),
    ...taskItems.map((item) => ({
      key: `t-${item.id}`,
      date: item.meta && /^\d{4}-\d{2}-\d{2}/.test(item.meta) ? item.meta.slice(0, 10) : '',
      title: item.title,
      kind: t('connected.entity.task'),
      done: false,
      href: entityHref('task', item.id),
      milestone: null as ProjectMilestone | null,
    })),
  ].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));

  return (
    <Page>
      <DetailHeader
        backHref="/projects"
        backLabel={t('nav.projects')}
        title={project.name}
        subtitle={project.description ?? undefined}
        icon={<FolderKanban size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="warning"
        area={project.area}
        actions={
          <Button variant="ghost" href={`/projects?edit=${id}`}>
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
            { label: t('connected.detail.status'), value: enumLabel(t, project.status, PROJECT_STATUS_KEYS) },
            {
              label: t('connected.detail.progress'),
              value: formatPercent(project.progressPercentage ?? 0, locale),
            },
            { label: t('connected.detail.targetDate'), value: project.targetDate ? formatDate(project.targetDate, locale) : null },
            { label: t('connected.detail.goal'), value: goalName ? <bdi>{goalName}</bdi> : null },
            { label: t('connected.detail.created'), value: formatDate(project.createdAt, locale) },
            { label: t('connected.detail.updated'), value: formatDate(project.updatedAt, locale) },
          ]}
        />
        <div style={{ marginTop: 12 }}>
          <ProgressBar value={project.progressPercentage ?? 0} tone="warning" />
        </div>
        <div className="ui-form-grid" style={{ marginTop: 14 }}>
          <Field label={t('connected.area.label')}>
            <EntityPicker
              type="area"
              value={project.areaId ?? null}
              valueLabel={project.area?.name ?? null}
              label={t('connected.area.label')}
              onChange={(areaId) => void patch({ areaId })}
            />
          </Field>
          <Field label={t('connected.detail.goal')}>
            <EntityPicker
              type="goal"
              value={project.goalId ?? null}
              valueLabel={goalName}
              label={t('connected.detail.goal')}
              onChange={(goalId) => void patch({ goalId })}
            />
          </Field>
        </div>
      </Card>

      <Card label={t('connected.detail.timeline')}>
        <CardHead>
          <CardTitle>{t('connected.detail.timeline')}</CardTitle>
        </CardHead>
        {timeline.length === 0 ? (
          <EmptyLine>{t('connected.related.empty')}</EmptyLine>
        ) : (
          <List>
            {timeline.map((entry) => (
              <Row
                key={entry.key}
                check={
                  entry.milestone ? (
                    <Check
                      checked={entry.milestone.isCompleted}
                      label={entry.title}
                      onChange={() =>
                        void apiClient.projects
                          .updateMilestone(id, entry.milestone!.id, { isCompleted: !entry.milestone!.isCompleted })
                          .then(load)
                          .catch(fail)
                      }
                    />
                  ) : undefined
                }
                title={entry.title}
                done={entry.done}
                meta={
                  <>
                    <span>{entry.kind}</span>
                    {entry.date ? <span>{formatDate(entry.date, locale)}</span> : null}
                  </>
                }
                onOpen={entry.href ? () => router.push(entry.href!) : undefined}
                actions={
                  entry.milestone ? (
                    <>
                      <RowAction
                        onClick={() => {
                          setEditingMilestone(entry.milestone);
                          setMilestoneTitle(entry.milestone!.title);
                          setMilestoneDate(entry.milestone!.targetDate ? String(entry.milestone!.targetDate).slice(0, 10) : '');
                        }}
                      >
                        {t('connected.detail.editMilestone')}
                      </RowAction>
                      <RowAction
                        danger
                        onClick={() =>
                          void apiClient.projects.deleteMilestone(id, entry.milestone!.id).then(load).catch(fail)
                        }
                      >
                        {t('connected.detail.deleteMilestone')}
                      </RowAction>
                    </>
                  ) : undefined
                }
              />
            ))}
          </List>
        )}
      </Card>

      <Card label={t('connected.detail.spend')}>
        <CardHead>
          <CardTitle>{t('connected.detail.spend')}</CardTitle>
        </CardHead>
        {(project.spendByCurrency ?? []).length === 0 ? (
          <EmptyLine>{t('connected.detail.noSpend')}</EmptyLine>
        ) : (
          (project.spendByCurrency ?? []).map((row) => (
            <div key={row.currency} className="cx-spend-row">
              <strong>{row.currency}</strong>
              <span>
                {t('connected.detail.income')}:{' '}
                <bdi className="cx-money cx-money--income">{row.incomeTotal}</bdi>
              </span>
              <span>
                {t('connected.detail.expense')}:{' '}
                <bdi className="cx-money cx-money--expense">{row.expenseTotal}</bdi>
              </span>
              <span>
                {t('connected.detail.net')}: <bdi className="cx-money">{row.netTotal}</bdi>
              </span>
            </div>
          ))
        )}
      </Card>

      <RelatedItems entityType="project" entityId={id} data={related.data} onChanged={() => { load(); related.reload(); }} />

      <Sheet
        open={Boolean(editingMilestone)}
        onClose={() => setEditingMilestone(null)}
        title={t('connected.detail.editMilestone')}
        footer={
          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={() => setEditingMilestone(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() => {
                if (!editingMilestone || !milestoneTitle.trim()) return;
                void apiClient.projects
                  .updateMilestone(id, editingMilestone.id, {
                    title: milestoneTitle.trim(),
                    targetDate: milestoneDate || null,
                  })
                  .then(() => {
                    setEditingMilestone(null);
                    load();
                  })
                  .catch(fail);
              }}
            >
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <form className="ui-form" onSubmit={(event) => event.preventDefault()}>
          <Field label={t('connected.detail.milestoneTitle')} htmlFor="project-milestone-title">
            <TextInput
              id="project-milestone-title"
              value={milestoneTitle}
              onChange={(event) => setMilestoneTitle(event.target.value)}
              required
            />
          </Field>
          <Field label={t('connected.detail.targetDate')} htmlFor="project-milestone-date">
            <TextInput
              id="project-milestone-date"
              type="date"
              value={milestoneDate}
              onChange={(event) => setMilestoneDate(event.target.value)}
            />
          </Field>
        </form>
      </Sheet>
    </Page>
  );
}
