'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { ListChecks } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { enumLabel, TASK_PRIORITY_KEYS, TASK_STATUS_KEYS } from '@/lib/i18n/enums';
import { Button, Card, CardHead, CardTitle, Check, Field, List, Page, Row } from '@/components/design';
import { useToast } from '@/components/ui/toast';
import { connectedApi, type TaskX } from '@/lib/connected';
import { EntityPicker } from '@/components/connected/entity-picker';
import { RelatedItems, useRelated } from '@/components/connected/related-items';
import { DetailError, DetailHeader, DetailLoading, KvGrid } from '@/components/connected/detail-shell';

export default function TaskDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { t, locale } = useTranslation();
  const { showToast } = useToast();
  const [task, setTask] = useState<TaskX | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const related = useRelated('task', id);

  const load = useCallback(() => {
    setLoading(true);
    apiClient.tasks
      .get(id)
      .then((row) => {
        setTask(row as TaskX);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : t('connected.detail.notFound')))
      .finally(() => setLoading(false));
  }, [id, t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  if (loading && !task) return <DetailLoading />;
  if (!task) return <DetailError message={error ?? t('connected.detail.notFound')} backHref="/tasks" onRetry={load} />;

  const patch = async (body: Record<string, unknown>) => {
    try {
      await connectedApi.patchEntity('task', id, body);
      load();
      related.reload();
    } catch (err: unknown) {
      showToast({ type: 'error', title: t('common.error'), message: err instanceof Error ? err.message : undefined });
    }
  };

  const groupItem = (key: string) => related.data?.groups.find((g) => g.key === key)?.items[0];
  const projectName = task.project?.name ?? groupItem('project')?.title ?? null;
  const goalName = task.goal?.title ?? groupItem('goal')?.title ?? null;

  return (
    <Page>
      <DetailHeader
        backHref="/tasks"
        backLabel={t('nav.tasks')}
        title={task.title}
        subtitle={task.description ?? undefined}
        icon={<ListChecks size={20} strokeWidth={1.9} aria-hidden="true" />}
        area={task.area}
        actions={
          <>
            {task.status !== 'DONE' ? (
              <Button
                onClick={() =>
                  void apiClient.tasks
                    .complete(id)
                    .then(load)
                    .catch((err: unknown) =>
                      showToast({ type: 'error', title: t('common.error'), message: err instanceof Error ? err.message : undefined })
                    )
                }
              >
                {t('connected.detail.complete')}
              </Button>
            ) : null}
            <Button variant="ghost" href={`/tasks?edit=${id}`}>
              {t('connected.detail.edit')}
            </Button>
          </>
        }
      />

      <Card label={t('connected.detail.keyFields')}>
        <CardHead>
          <CardTitle>{t('connected.detail.keyFields')}</CardTitle>
        </CardHead>
        <KvGrid
          items={[
            { label: t('connected.detail.status'), value: enumLabel(t, task.status, TASK_STATUS_KEYS) },
            { label: t('connected.detail.priority'), value: enumLabel(t, task.priority, TASK_PRIORITY_KEYS) },
            { label: t('connected.detail.dueDate'), value: task.dueDate ? formatDate(task.dueDate, locale) : null },
            { label: t('connected.detail.project'), value: projectName ? <bdi>{projectName}</bdi> : null },
            { label: t('connected.detail.goal'), value: goalName ? <bdi>{goalName}</bdi> : null },
            { label: t('connected.detail.created'), value: formatDate(task.createdAt, locale) },
            { label: t('connected.detail.updated'), value: formatDate(task.updatedAt, locale) },
          ]}
        />
        <div className="ui-form-grid" style={{ marginTop: 14 }}>
          <Field label={t('connected.area.label')}>
            <EntityPicker
              type="area"
              value={task.areaId ?? null}
              valueLabel={task.area?.name ?? null}
              label={t('connected.area.label')}
              onChange={(areaId) => void patch({ areaId })}
            />
          </Field>
          <Field label={t('connected.inbox.title')}>
            <label className="cx-check-row">
              <input
                type="checkbox"
                checked={Boolean(task.inboxAt)}
                onChange={(event) => void patch({ inInbox: event.target.checked })}
              />
              <span>{t('connected.detail.inboxToggle')}</span>
            </label>
          </Field>
        </div>
      </Card>

      {task.checklist && task.checklist.length > 0 ? (
        <Card label={t('connected.detail.checklist')}>
          <CardHead>
            <CardTitle>{t('connected.detail.checklist')}</CardTitle>
          </CardHead>
          <List>
            {task.checklist.map((item) => (
              <Row
                key={item.id}
                check={
                  <Check
                    checked={item.isCompleted}
                    label={item.title}
                    onChange={() =>
                      void apiClient.tasks
                        .updateChecklistItem(id, item.id, { isCompleted: !item.isCompleted })
                        .then(load)
                        .catch(() => undefined)
                    }
                  />
                }
                title={item.title}
                done={item.isCompleted}
              />
            ))}
          </List>
        </Card>
      ) : null}

      <RelatedItems entityType="task" entityId={id} data={related.data} onChanged={() => { load(); related.reload(); }} />
    </Page>
  );
}
