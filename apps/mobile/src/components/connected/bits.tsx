// Life OS Mobile — small connected controls: area filter chips, toggle row,
// area badge, and the goal milestone editor shared by goal detail.

import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Check, Compass } from 'lucide-react-native';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';
import { apiClient } from '../../services/api';
import { areaTone, type AreaRef, type LifeArea } from '../../lib/connected';
import {
  Button,
  EmptyState,
  Field,
  FilterRow,
  IconTile,
  Pill,
  Row,
  Sheet,
  TextField,
} from '../design';

/** null = all areas, 'none' = deliberately unlinked, otherwise an area id. */
export type AreaFilterValue = string | null;

export function useAreas(): { areas: LifeArea[]; reload: () => Promise<void> } {
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const reload = useCallback(async () => {
    try {
      const result = await apiClient.connected.listAreas();
      setAreas(result.filter((area) => !area.archivedAt));
    } catch {
      // The filter simply offers All / No area until areas can be read.
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { areas, reload };
}

export function AreaFilter({
  value,
  onChange,
  areas,
}: {
  value: AreaFilterValue;
  onChange: (next: AreaFilterValue) => void;
  areas: readonly LifeArea[];
}) {
  const { t } = useTranslation();
  if (areas.length === 0 && value === null) return null;
  return (
    <FilterRow>
      <Pill label={t('connected.areas.allAreas')} active={value === null} onPress={() => onChange(null)} />
      {areas.map((area) => (
        <Pill
          key={area.id}
          label={area.name}
          active={value === area.id}
          onPress={() => onChange(value === area.id ? null : area.id)}
        />
      ))}
      <Pill label={t('connected.areas.noArea')} active={value === 'none'} onPress={() => onChange('none')} />
    </FilterRow>
  );
}

/** Client-side area match for a loaded list row. */
export function matchesArea(dto: unknown, filter: AreaFilterValue): boolean {
  if (filter === null) return true;
  const fields = (dto ?? {}) as { areaId?: string | null; area?: AreaRef | null };
  const areaId = fields.areaId ?? fields.area?.id ?? null;
  return filter === 'none' ? areaId === null : areaId === filter;
}

export function AreaBadge({ area }: { area?: AreaRef | null }) {
  if (!area) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <IconTile tone={areaTone(area.colorTag)} size={20}>
        <Compass size={11} />
      </IconTile>
      <Pill label={area.name} />
    </View>
  );
}

export function ToggleRow({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const { home } = useTheme();
  const { textAlign, rowDirection } = useTranslation();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={{
        flexDirection: rowDirection,
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        minHeight: 44,
        paddingVertical: 8,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text style={{ flex: 1, color: home.textPrimary, fontSize: 13.5, fontWeight: '600', textAlign }}>
        {label}
      </Text>
      <View
        style={{
          width: 46,
          height: 28,
          borderRadius: 999,
          backgroundColor: value ? home.accent : home.inset,
          justifyContent: 'center',
          paddingHorizontal: 3,
          alignItems: value ? 'flex-end' : 'flex-start',
        }}
      >
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 999,
            backgroundColor: home.card,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {value ? <Check size={13} color={home.accent} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

/* ---------------------------------------------------------- milestones */

export interface GoalMilestoneLike {
  readonly id: string;
  readonly title: string;
  readonly targetDate?: string | null;
  readonly targetValue?: number | null;
  readonly isCompleted: boolean;
  readonly order?: number;
}

export function GoalMilestones({
  goalId,
  milestones,
  onChanged,
}: {
  goalId: string;
  milestones: readonly GoalMilestoneLike[];
  onChanged: () => void;
}) {
  const { home } = useTheme();
  const { t } = useTranslation();
  const [editing, setEditing] = useState<GoalMilestoneLike | null>(null);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [targetValue, setTargetValue] = useState('');
  const [order, setOrder] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const sorted = [...milestones].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.targetDate ?? '').localeCompare(String(b.targetDate ?? ''))
  );

  const openEditor = (milestone: GoalMilestoneLike | null) => {
    setEditing(milestone);
    setCreating(milestone === null);
    setTitle(milestone?.title ?? '');
    setTargetDate(milestone?.targetDate ? String(milestone.targetDate).slice(0, 10) : '');
    setTargetValue(milestone?.targetValue === null || milestone?.targetValue === undefined ? '' : String(milestone.targetValue));
    setOrder(milestone?.order === undefined ? '' : String(milestone.order));
    setError('');
  };

  const close = () => {
    setEditing(null);
    setCreating(false);
    setError('');
  };

  const save = async () => {
    if (!title.trim()) {
      setError(t('common.required'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const input = {
        title: title.trim(),
        targetDate: /^\d{4}-\d{2}-\d{2}$/.test(targetDate.trim()) ? targetDate.trim() : null,
        targetValue: targetValue.trim() === '' ? null : Number(targetValue),
        ...(order.trim() === '' ? {} : { order: Number(order) }),
      };
      if (editing) {
        await apiClient.connected.updateGoalMilestone(goalId, editing.id, input);
      } else {
        await apiClient.goals.addMilestone(goalId, input as never);
      }
      close();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (milestone: GoalMilestoneLike) => {
    try {
      await apiClient.connected.updateGoalMilestone(goalId, milestone.id, {
        isCompleted: !milestone.isCompleted,
      });
      onChanged();
    } catch {
      Alert.alert(t('common.error'), t('connected.common.saveFailed'));
    }
  };

  const remove = (milestone: GoalMilestoneLike) => {
    Alert.alert(t('connected.milestone.delete'), t('common.deleteWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await apiClient.connected.deleteGoalMilestone(goalId, milestone.id);
              close();
              onChanged();
            } catch {
              Alert.alert(t('common.error'), t('connected.common.saveFailed'));
            }
          })();
        },
      },
    ]);
  };

  return (
    <View style={{ gap: 4 }}>
      {sorted.length === 0 ? (
        <EmptyState title={t('connected.milestone.empty')} />
      ) : (
        sorted.map((milestone, index) => (
          <Row
            key={milestone.id}
            first={index === 0}
            title={milestone.title}
            meta={
              [
                milestone.targetDate ? String(milestone.targetDate).slice(0, 10) : null,
                milestone.targetValue === null || milestone.targetValue === undefined
                  ? null
                  : String(milestone.targetValue),
              ]
                .filter(Boolean)
                .join(' · ') || undefined
            }
            check={
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: milestone.isCompleted }}
                accessibilityLabel={milestone.title}
                hitSlop={12}
                onPress={() => void toggle(milestone)}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 7,
                  borderWidth: 1.5,
                  borderColor: milestone.isCompleted ? home.accent : home.textMuted,
                  backgroundColor: milestone.isCompleted ? home.accent : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {milestone.isCompleted ? <Check size={14} color={home.accentText} /> : null}
              </Pressable>
            }
            onOpen={() => openEditor(milestone)}
          />
        ))
      )}
      <View style={{ marginTop: 10 }}>
        <Button label={t('connected.milestone.add')} variant="secondary" onPress={() => openEditor(null)} />
      </View>

      <Sheet
        open={creating || !!editing}
        onClose={close}
        title={editing ? t('connected.milestone.edit') : t('connected.milestone.add')}
        footer={
          <>
            {editing ? (
              <View style={{ flex: 1 }}>
                <Button label={t('common.delete')} variant="danger" onPress={() => remove(editing)} />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <Button label={t('common.cancel')} variant="secondary" onPress={close} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={t('common.save')} disabled={busy} onPress={() => void save()} />
            </View>
          </>
        }
      >
        <Field label={t('connected.milestone.name')}>
          <TextField value={title} onChangeText={setTitle} />
        </Field>
        <Field label={t('connected.milestone.targetDate')}>
          <TextField value={targetDate} onChangeText={setTargetDate} placeholder="YYYY-MM-DD" />
        </Field>
        <Field label={t('connected.milestone.targetValue')}>
          <TextField value={targetValue} onChangeText={setTargetValue} keyboardType="decimal-pad" />
        </Field>
        <Field label={t('connected.milestone.order')}>
          <TextField value={order} onChangeText={setOrder} keyboardType="number-pad" />
        </Field>
        {error ? <Text style={{ color: home.danger, fontSize: 12 }}>{error}</Text> : null}
      </Sheet>
    </View>
  );
}
