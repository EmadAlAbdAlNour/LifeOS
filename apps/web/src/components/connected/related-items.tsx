'use client';

// Life OS — RelatedItems: the grouped links of one record, from
// GET /api/{type}/[id]/related. Rows navigate to the linked record; where the
// link field is known the link can be removed, and new links are added with
// the EntityPicker (or created in context via the list page's quick-add).

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import { Card, CardHead, CardTitle, EmptyLine, List, Row, RowAction } from '@/components/design';
import { useToast } from '@/components/ui/toast';
import {
  connectedApi,
  entityCreateHref,
  entityHref,
  linkFieldFor,
  NOTE_PARENT_FIELD,
  type EntityType,
  type RelatedGroup,
  type RelatedItem,
  type RelatedResponse,
} from '@/lib/connected';
import { EntityPicker } from './entity-picker';

export function useRelated(entityType: string, entityId: string | null) {
  const [data, setData] = useState<RelatedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const reload = useCallback(() => {
    if (!entityId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    connectedApi
      .related(entityType, entityId, 10)
      .then((res) => {
        setData(res);
        setError(false);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [entityType, entityId]);
  useEffect(() => {
    void Promise.resolve().then(() => reload());
  }, [reload]);
  return { data, loading, error, reload };
}

const ADDABLE: Record<string, { group: string; type: EntityType }[]> = {
  task: [
    { group: 'project', type: 'project' },
    { group: 'goal', type: 'goal' },
    { group: 'area', type: 'area' },
    { group: 'notes', type: 'note' },
  ],
  project: [
    { group: 'goal', type: 'goal' },
    { group: 'area', type: 'area' },
    { group: 'tasks', type: 'task' },
    { group: 'notes', type: 'note' },
  ],
  goal: [
    { group: 'area', type: 'area' },
    { group: 'projects', type: 'project' },
    { group: 'tasks', type: 'task' },
    { group: 'habits', type: 'habit' },
    { group: 'notes', type: 'note' },
    { group: 'savingsTargets', type: 'savingsTarget' },
  ],
  habit: [
    { group: 'goal', type: 'goal' },
    { group: 'area', type: 'area' },
    { group: 'replacement', type: 'habit' },
    { group: 'notes', type: 'note' },
  ],
  note: [
    { group: 'area', type: 'area' },
    { group: 'parent', type: 'project' },
  ],
};

const NON_NAVIGABLE = new Set(['milestone', 'checklistItem']);

export function RelatedItems({
  entityType,
  entityId,
  data: provided,
  onChanged,
}: {
  entityType: string;
  entityId: string;
  data?: RelatedResponse | null;
  onChanged?: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { showToast } = useToast();
  const fetched = useRelated(entityType, provided === undefined ? entityId : null);
  const data = provided === undefined ? fetched.data : provided;
  const [addingGroup, setAddingGroup] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    if (provided === undefined) fetched.reload();
    onChanged?.();
  };

  const applyLink = async (groupKey: string, itemType: string, itemId: string | null) => {
    const link = linkFieldFor(entityType, groupKey);
    if (!link) return;
    setBusy(true);
    try {
      if (entityType === 'note' && groupKey === 'parent') {
        const field = NOTE_PARENT_FIELD[itemType];
        if (field) {
          await connectedApi.patchEntity('note', entityId, {
            [field]: itemId,
            parentType: itemId ? itemType.toUpperCase() : null,
          });
        }
      } else if (link.on === 'page') {
        await connectedApi.patchEntity(entityType, entityId, { [link.field]: itemId });
      } else if (itemId) {
        await connectedApi.patchEntity(itemType, itemId, { [link.field]: entityId });
      }
      showToast({ type: 'success', title: t(itemId ? 'connected.common.linkAdded' : 'connected.common.linkRemoved') });
      setAddingGroup(null);
      refresh();
    } catch (err: unknown) {
      showToast({ type: 'error', title: t('common.error'), message: err instanceof Error ? err.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  const removeLink = async (group: RelatedGroup, item: RelatedItem) => {
    const link = linkFieldFor(entityType, group.key);
    if (!link) return;
    if (link.on === 'item') {
      setBusy(true);
      try {
        await connectedApi.patchEntity(item.type, item.id, { [link.field]: null });
        showToast({ type: 'success', title: t('connected.common.linkRemoved') });
        refresh();
      } catch (err: unknown) {
        showToast({ type: 'error', title: t('common.error'), message: err instanceof Error ? err.message : undefined });
      } finally {
        setBusy(false);
      }
      return;
    }
    await applyLink(group.key, item.type, null);
  };

  const groups = (data?.groups ?? []).filter((group) => group.items.length > 0);
  const addable = ADDABLE[entityType] ?? [];

  return (
    <Card label={t('connected.related.title')}>
      <CardHead>
        <CardTitle>{t('connected.related.title')}</CardTitle>
      </CardHead>
      {provided === undefined && fetched.loading ? (
        <EmptyLine>{t('connected.common.loading')}</EmptyLine>
      ) : provided === undefined && fetched.error ? (
        <EmptyLine>
          {t('connected.related.error')}{' '}
          <button type="button" className="ui-row-action" onClick={fetched.reload}>
            {t('connected.common.retry')}
          </button>
        </EmptyLine>
      ) : groups.length === 0 ? (
        <EmptyLine>{t('connected.related.empty')}</EmptyLine>
      ) : (
        groups.map((group) => {
          const link = linkFieldFor(entityType, group.key);
          const groupLabel = t(`connected.group.${group.key}`);
          return (
            <div key={group.key} className="cx-related-group">
              <div className="cx-related-head">
                <span className="cx-related-title">
                  {groupLabel === `connected.group.${group.key}` ? group.key : groupLabel} · {group.count}
                </span>
              </div>
              <List>
                {group.items.map((item) => (
                  <Row
                    key={`${item.type}-${item.id}`}
                    title={item.title}
                    meta={
                      <>
                        {item.context ? (
                          <span>
                            <bdi>{item.context}</bdi>
                          </span>
                        ) : null}
                        {item.meta ? (
                          <span>
                            <bdi>{item.meta}</bdi>
                          </span>
                        ) : null}
                      </>
                    }
                    onOpen={NON_NAVIGABLE.has(item.type) ? undefined : () => router.push(entityHref(item.type, item.id))}
                    actions={
                      link ? (
                        <RowAction danger onClick={() => void removeLink(group, item)}>
                          {t('connected.related.removeLink')}
                        </RowAction>
                      ) : undefined
                    }
                  />
                ))}
              </List>
            </div>
          );
        })
      )}

      {addable.length > 0 ? (
        <div className="cx-related-group">
          <div className="cx-related-head">
            <span className="cx-related-title">{t('connected.related.add')}</span>
          </div>
          <div className="cx-related-actions">
            {addable.map(({ group, type }) => (
              <React.Fragment key={group}>
                <RowAction onClick={() => setAddingGroup(addingGroup === group ? null : group)}>
                  + {t(`connected.entity.${type}`)}
                </RowAction>
                <Link className="ui-row-action" href={entityCreateHref(type)}>
                  {t('connected.related.create')} {t(`connected.entity.${type}`)}
                </Link>
              </React.Fragment>
            ))}
          </div>
          {addingGroup
            ? (() => {
                const target = addable.find((entry) => entry.group === addingGroup);
                if (!target) return null;
                return (
                  <div className="cx-related-picker">
                    <EntityPicker
                      type={target.type}
                      value={null}
                      label={t(`connected.entity.${target.type}`)}
                      disabled={busy}
                      excludeId={target.type === entityType ? entityId : undefined}
                      onChange={(id) => {
                        if (id) void applyLink(target.group, target.type, id);
                      }}
                    />
                  </div>
                );
              })()
            : null}
        </div>
      ) : null}
      {busy ? <EmptyLine>{t('connected.common.loading')}</EmptyLine> : null}
    </Card>
  );
}
