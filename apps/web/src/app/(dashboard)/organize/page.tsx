'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import {
  Button,
  Card,
  CardHead,
  CardTitle,
  EmptyLine,
  EmptyState,
  List,
  Page,
  PageHead,
  Row,
  RowAction,
} from '@/components/design';
import { useToast } from '@/components/ui/toast';
import { connectedApi, entityHref, type OrganizeGroup, type OrganizeItem } from '@/lib/connected';

export default function OrganizePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { showToast } = useToast();
  const [groups, setGroups] = useState<OrganizeGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastDismissed, setLastDismissed] = useState<OrganizeItem | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    connectedApi.organize
      .suggestions()
      .then((res) => {
        setGroups(res.groups ?? []);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : t('connected.organize.error')))
      .finally(() => setLoading(false));
  }, [t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const dismiss = async (item: OrganizeItem) => {
    try {
      await connectedApi.organize.dismiss({ ruleId: item.ruleId, entityType: item.entityType, entityId: item.entityId });
      setLastDismissed(item);
      setGroups((prev) =>
        prev
          .map((group) => ({
            ...group,
            items: group.items.filter((row) => !(row.ruleId === item.ruleId && row.entityId === item.entityId)),
          }))
          .filter((group) => group.items.length > 0)
      );
      showToast({ type: 'success', title: t('connected.organize.dismissed') });
    } catch (err: unknown) {
      showToast({ type: 'error', title: t('common.error'), message: err instanceof Error ? err.message : undefined });
    }
  };

  const undo = async () => {
    if (!lastDismissed) return;
    try {
      await connectedApi.organize.undismiss({
        ruleId: lastDismissed.ruleId,
        entityType: lastDismissed.entityType,
        entityId: lastDismissed.entityId,
      });
      setLastDismissed(null);
      load();
    } catch (err: unknown) {
      showToast({ type: 'error', title: t('common.error'), message: err instanceof Error ? err.message : undefined });
    }
  };

  const openItem = (item: OrganizeItem) => {
    if (item.entityType === 'category' || item.entityType === 'savingsTarget') {
      router.push('/finances');
    } else if (item.entityType === 'milestone') {
      router.push('/goals');
    } else {
      router.push(entityHref(item.entityType, item.entityId));
    }
  };

  const total = groups.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <Page>
      <PageHead
        title={t('connected.organize.title')}
        subtitle={t('connected.organize.subtitle')}
        icon={<Sparkles size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="purple"
      >
        {lastDismissed ? (
          <Button variant="ghost" onClick={() => void undo()}>
            {t('connected.organize.undo')}
          </Button>
        ) : null}
      </PageHead>

      {loading ? (
        <Card>
          <EmptyLine>{t('connected.common.loading')}</EmptyLine>
        </Card>
      ) : error ? (
        <Card role="alert">
          <EmptyState title={t('connected.organize.error')} description={error} action={<Button onClick={load}>{t('connected.common.retry')}</Button>} />
        </Card>
      ) : total === 0 ? (
        <Card>
          <EmptyState title={t('connected.organize.emptyTitle')} description={t('connected.organize.emptyBody')} />
        </Card>
      ) : (
        groups.map((group) => (
          <Card key={group.ruleId} label={t(`organize.reason.${group.ruleId}`)}>
            <CardHead>
              <CardTitle>
                {t(`organize.reason.${group.ruleId}`)} · {group.count}
              </CardTitle>
            </CardHead>
            <List>
              {group.items.map((item) => (
                <Row
                  key={`${item.ruleId}-${item.entityType}-${item.entityId}`}
                  title={item.title}
                  meta={
                    <>
                      <span>{t(`connected.entity.${item.entityType}`) === `connected.entity.${item.entityType}` ? item.entityType : t(`connected.entity.${item.entityType}`)}</span>
                      {item.ageDays != null ? <span>{t('connected.organize.ageDays', { days: item.ageDays })}</span> : null}
                      <span>{t(item.reasonKey)}</span>
                    </>
                  }
                  onOpen={() => openItem(item)}
                  actions={
                    <RowAction onClick={() => void dismiss(item)}>{t('connected.organize.dismiss')}</RowAction>
                  }
                />
              ))}
            </List>
          </Card>
        ))
      )}
    </Page>
  );
}
