'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Inbox } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import {
  Button,
  Card,
  EmptyLine,
  EmptyState,
  Field,
  List,
  Page,
  PageHead,
  Row,
  RowAction,
  TextInput,
} from '@/components/design';
import { useToast } from '@/components/ui/toast';
import { connectedApi, entityHref, type InboxItem } from '@/lib/connected';
import { EntityPicker } from '@/components/connected/entity-picker';

export default function InboxPage() {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const { showToast } = useToast();
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    connectedApi.inbox
      .list()
      .then((res) => {
        setItems(res.items ?? []);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : t('connected.inbox.error')))
      .finally(() => setLoading(false));
  }, [t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const process = async (
    item: InboxItem,
    action: 'remove' | 'complete' | 'archive' | 'schedule' | 'link' | 'convert',
    extra: { dueDate?: string; projectId?: string; goalId?: string; areaId?: string } = {}
  ) => {
    setBusy(true);
    try {
      await connectedApi.inbox.process({ entityType: item.type, entityId: item.id, action, ...extra });
      showToast({ type: 'success', title: t('connected.inbox.done') });
      setProcessingId(null);
      load();
    } catch (err: unknown) {
      showToast({ type: 'error', title: t('common.error'), message: err instanceof Error ? err.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <PageHead
        title={t('connected.inbox.title')}
        subtitle={t('connected.inbox.subtitle')}
        icon={<Inbox size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="accent"
      />

      {loading ? (
        <Card>
          <EmptyLine>{t('connected.common.loading')}</EmptyLine>
        </Card>
      ) : error ? (
        <Card role="alert">
          <EmptyState title={t('connected.inbox.error')} description={error} action={<Button onClick={load}>{t('connected.common.retry')}</Button>} />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState title={t('connected.inbox.emptyTitle')} description={t('connected.inbox.emptyBody')} />
        </Card>
      ) : (
        <Card>
          <List>
            {items.map((item) => (
              <React.Fragment key={`${item.type}-${item.id}`}>
                <Row
                  title={item.title}
                  meta={
                    <>
                      <span>{t(`connected.entity.${item.type}`)}</span>
                      <span>{t('connected.inbox.savedAt', { date: formatDate(item.inboxAt ?? item.createdAt, locale) })}</span>
                      {item.meta ? <span><bdi>{item.meta}</bdi></span> : null}
                    </>
                  }
                  onOpen={() => router.push(entityHref(item.type, item.id))}
                  actions={
                    <RowAction onClick={() => setProcessingId(processingId === item.id ? null : item.id)}>
                      {t('connected.inbox.process')}
                    </RowAction>
                  }
                />
                {processingId === item.id ? (
                  <div className="cx-process-panel">
                    <div className="cx-inbox-actions">
                      <Button variant="ghost" disabled={busy} onClick={() => void process(item, 'remove')}>
                        {t('connected.inbox.remove')}
                      </Button>
                      {item.type === 'task' ? (
                        <Button variant="ghost" disabled={busy} onClick={() => void process(item, 'complete')}>
                          {t('connected.inbox.complete')}
                        </Button>
                      ) : null}
                      <Button variant="ghost" disabled={busy} onClick={() => void process(item, 'archive')}>
                        {t('connected.inbox.archive')}
                      </Button>
                      <Button variant="ghost" disabled={busy} onClick={() => void process(item, 'convert')}>
                        {item.type === 'task' ? t('connected.inbox.convertToNote') : t('connected.inbox.convertToTask')}
                      </Button>
                    </div>
                    {item.type === 'task' ? (
                      <div className="ui-inline">
                        <Field label={t('connected.inbox.dueDate')} htmlFor={`inbox-due-${item.id}`}>
                          <TextInput
                            id={`inbox-due-${item.id}`}
                            type="date"
                            value={dueDate}
                            onChange={(e) => setDueDate(e.target.value)}
                          />
                        </Field>
                        <Button
                          variant="ghost"
                          disabled={busy || !dueDate}
                          onClick={() => void process(item, 'schedule', { dueDate })}
                        >
                          {t('connected.inbox.schedule')}
                        </Button>
                      </div>
                    ) : null}
                    <div className="ui-form-grid ui-form-grid--3">
                      <Field label={t('connected.inbox.linkProject')}>
                        <EntityPicker
                          type="project"
                          value={null}
                          label={t('connected.inbox.linkProject')}
                          disabled={busy}
                          onChange={(projectId) => {
                            if (projectId) void process(item, 'link', { projectId });
                          }}
                        />
                      </Field>
                      <Field label={t('connected.inbox.linkGoal')}>
                        <EntityPicker
                          type="goal"
                          value={null}
                          label={t('connected.inbox.linkGoal')}
                          disabled={busy}
                          onChange={(goalId) => {
                            if (goalId) void process(item, 'link', { goalId });
                          }}
                        />
                      </Field>
                      <Field label={t('connected.inbox.linkArea')}>
                        <EntityPicker
                          type="area"
                          value={null}
                          label={t('connected.inbox.linkArea')}
                          disabled={busy}
                          onChange={(areaId) => {
                            if (areaId) void process(item, 'link', { areaId });
                          }}
                        />
                      </Field>
                    </div>
                  </div>
                ) : null}
              </React.Fragment>
            ))}
          </List>
        </Card>
      )}
    </Page>
  );
}
