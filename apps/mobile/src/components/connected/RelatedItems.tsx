// Life OS Mobile — RelatedItems: everything linked to one record
//
// Groups, counts and navigation come from GET /api/<type>/<id>/related.
// Where the link field is known the row can unlink, and the add actions
// below link through the same deterministic picker the forms use.

import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Link2, X } from 'lucide-react-native';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';
import { apiClient } from '../../services/api';
import {
  PLURAL,
  routeForEntity,
  type PickerType,
  type RelatedGroup,
  type RelatedItem,
} from '../../lib/connected';
import type { LinkDraft } from '../../lib/edit-forms';
import { Button, Card, CardHead, EmptyState, Loading, Row } from '../design';
import { EntityPicker } from './EntityPicker';

type Patch = Record<string, unknown>;

const patchTask = (id: string, patch: Patch) =>
  apiClient.tasks.update(id, patch as never);
const patchProject = (id: string, patch: Patch) =>
  apiClient.projects.update(id, patch as never);
const patchGoal = (id: string, patch: Patch) =>
  apiClient.goals.update(id, patch as never);
const patchHabit = (id: string, patch: Patch) =>
  apiClient.habits.update(id, patch as never);
const patchNote = (id: string, patch: Patch) =>
  apiClient.notes.update(id, patch as never);
const patchSavings = (id: string, patch: Patch) =>
  apiClient.finances.savingsTargets.update(id, patch as never);
const patchTransaction = (id: string, patch: Patch) =>
  apiClient.finances.transactions.update(id, patch as never);

/**
 * How to sever one related row, when the field that holds the link is
 * known. Returns null for rows that are history (records, checklist) or
 * whose link lives somewhere this screen cannot name.
 */
export function unlinkAction(
  entityType: string,
  entityId: string,
  groupKey: string,
  item: RelatedItem
): (() => Promise<unknown>) | null {
  const own = (patch: Patch) => {
    switch (entityType) {
      case 'task':
        return () => patchTask(entityId, patch);
      case 'project':
        return () => patchProject(entityId, patch);
      case 'goal':
        return () => patchGoal(entityId, patch);
      case 'habit':
        return () => patchHabit(entityId, patch);
      case 'note':
        return () => patchNote(entityId, patch);
      default:
        return null;
    }
  };

  if (groupKey === 'area' || item.type === 'area') return own({ areaId: null });
  if (entityType === 'task' && groupKey === 'project') return own({ projectId: null });
  if ((entityType === 'task' || entityType === 'habit' || entityType === 'project') && groupKey === 'goal') {
    return own({ goalId: null });
  }
  if (entityType === 'habit' && groupKey === 'replacement') return own({ replacementHabitId: null });
  if (entityType === 'note' && groupKey === 'parent') {
    return own({
      parentType: null,
      taskId: null,
      projectId: null,
      goalId: null,
      habitDefinitionId: null,
    });
  }
  // The link lives on the other record: clear it there.
  if (entityType === 'goal') {
    if (item.type === 'project') return () => patchProject(item.id, { goalId: null });
    if (item.type === 'habit') return () => patchHabit(item.id, { goalId: null });
    if (item.type === 'task') return () => patchTask(item.id, { goalId: null });
    if (item.type === 'savingsTarget') return () => patchSavings(item.id, { goalId: null });
    if (item.type === 'note') return () => patchNote(item.id, { goalId: null, parentType: null });
  }
  if (entityType === 'project') {
    if (item.type === 'task') return () => patchTask(item.id, { projectId: null });
    if (item.type === 'transaction') return () => patchTransaction(item.id, { projectId: null });
    if (item.type === 'note') return () => patchNote(item.id, { projectId: null, parentType: null });
  }
  if (entityType === 'task' && item.type === 'note') {
    return () => patchNote(item.id, { taskId: null, parentType: null });
  }
  if (entityType === 'habit') {
    if (item.type === 'note') return () => patchNote(item.id, { habitDefinitionId: null, parentType: null });
    if (groupKey === 'replaces') return () => patchHabit(item.id, { replacementHabitId: null });
  }
  return null;
}

export interface AddLinkAction {
  readonly key: string;
  readonly labelKey: string;
  readonly pickerType: PickerType;
  readonly apply: (selected: LinkDraft) => Promise<unknown>;
}

/** The links a record of this type can gain from its detail screen. */
export function addLinkActions(entityType: string, entityId: string): AddLinkAction[] {
  const area: AddLinkAction = {
    key: 'area',
    labelKey: 'connected.link.linkArea',
    pickerType: 'area',
    apply: (selected) => {
      const patch = { areaId: selected.id };
      switch (entityType) {
        case 'task':
          return patchTask(entityId, patch);
        case 'project':
          return patchProject(entityId, patch);
        case 'goal':
          return patchGoal(entityId, patch);
        case 'habit':
          return patchHabit(entityId, patch);
        default:
          return patchNote(entityId, patch);
      }
    },
  };
  switch (entityType) {
    case 'task':
      return [
        { key: 'project', labelKey: 'connected.link.linkProject', pickerType: 'project', apply: (s) => patchTask(entityId, { projectId: s.id }) },
        { key: 'goal', labelKey: 'connected.link.linkGoal', pickerType: 'goal', apply: (s) => patchTask(entityId, { goalId: s.id }) },
        area,
      ];
    case 'project':
      return [
        { key: 'goal', labelKey: 'connected.link.linkGoal', pickerType: 'goal', apply: (s) => patchProject(entityId, { goalId: s.id }) },
        { key: 'task', labelKey: 'connected.link.linkTask', pickerType: 'task', apply: (s) => (s.id ? patchTask(s.id, { projectId: entityId }) : Promise.resolve()) },
        area,
      ];
    case 'goal':
      return [
        { key: 'project', labelKey: 'connected.link.linkProject', pickerType: 'project', apply: (s) => (s.id ? patchProject(s.id, { goalId: entityId }) : Promise.resolve()) },
        { key: 'habit', labelKey: 'connected.link.linkHabit', pickerType: 'habit', apply: (s) => (s.id ? patchHabit(s.id, { goalId: entityId }) : Promise.resolve()) },
        { key: 'savings', labelKey: 'connected.link.linkSavings', pickerType: 'savingsTarget', apply: (s) => (s.id ? patchSavings(s.id, { goalId: entityId }) : Promise.resolve()) },
        area,
      ];
    case 'habit':
      return [
        { key: 'goal', labelKey: 'connected.link.linkGoal', pickerType: 'goal', apply: (s) => patchHabit(entityId, { goalId: s.id }) },
        { key: 'replacement', labelKey: 'connected.link.replacement', pickerType: 'habit', apply: (s) => patchHabit(entityId, { replacementHabitId: s.id }) },
        area,
      ];
    case 'note':
      return [area];
    default:
      return [];
  }
}

export function RelatedItems({
  entityType,
  entityId,
  refreshKey = 0,
  onChanged,
}: {
  entityType: string;
  entityId: string;
  refreshKey?: number;
  onChanged?: () => void;
}) {
  const router = useRouter();
  const { home } = useTheme();
  const { t } = useTranslation();
  const [groups, setGroups] = useState<RelatedGroup[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await apiClient.connected.getRelated(PLURAL[entityType] ?? entityType, entityId, 10);
      setGroups(result.groups.filter((group) => group.count > 0 || group.items.length > 0));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [entityType, entityId]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      await load();
      onChanged?.();
    } catch {
      Alert.alert(t('common.error'), t('connected.common.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const groupLabel = (key: string) => {
    const label = t(`connected.group.${key}`);
    return label === `connected.group.${key}` ? key : label;
  };

  return (
    <Card label={t('connected.related.title')}>
      <CardHead title={t('connected.related.title')} icon={<Link2 size={16} />} tone="teal" />
      {groups === null && !failed ? (
        <Loading />
      ) : failed ? (
        <View style={{ gap: 10 }}>
          <EmptyState title={t('common.loadFailed')} description={t('common.loadFailedBody')} />
          <Button label={t('common.retry')} variant="secondary" onPress={() => void load()} />
        </View>
      ) : groups && groups.length === 0 ? (
        <EmptyState title={t('connected.related.empty')} />
      ) : (
        (groups ?? []).map((group) => (
          <View key={group.key} style={{ marginTop: 6 }}>
            <Text style={{ color: home.textMuted, fontSize: 11.5, fontWeight: '700' }}>
              {groupLabel(group.key)} · {group.count}
            </Text>
            {group.items.map((item, index) => {
              const route = routeForEntity(item.type, item.id);
              const unlink = unlinkAction(entityType, entityId, group.key, item);
              return (
                <Row
                  key={`${item.type}-${item.id}`}
                  first={index === 0}
                  title={item.title}
                  meta={[item.meta, item.context].filter(Boolean).join(' · ') || undefined}
                  onOpen={route ? () => router.push(route as never) : undefined}
                  trailing={
                    unlink ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${t('connected.related.remove')}: ${item.title}`}
                        disabled={busy}
                        hitSlop={8}
                        onPress={() => void run(unlink)}
                        style={{
                          width: 44,
                          height: 44,
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: busy ? 0.5 : 1,
                        }}
                      >
                        <X size={16} color={home.textMuted} />
                      </Pressable>
                    ) : undefined
                  }
                />
              );
            })}
          </View>
        ))
      )}

      <View style={{ gap: 10, marginTop: 14 }}>
        {addLinkActions(entityType, entityId).map((action) => (
          <EntityPicker
            key={action.key}
            label={t(action.labelKey)}
            type={action.pickerType}
            value={{ id: null, title: null }}
            excludeIds={action.pickerType === entityType ? [entityId] : undefined}
            disabled={busy}
            onChange={(selected) => {
              if (selected.id) void run(() => action.apply(selected));
            }}
          />
        ))}
      </View>
    </Card>
  );
}
