// Life OS Mobile — Habit Management & Check-In Screen
// Standards: FR-HABIT-001..015, Non-Punitive Architecture, Medical Disclaimer

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  Alert,
} from 'react-native';
import type {
  HabitWithScheduleDto,
  HabitType,
  HabitRecordType,
  HabitRollingTrends,
} from '@lifeos/contracts';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { formatNumber } from '../../src/lib/receipt-format';
import { apiClient } from '../../src/services/api';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { SegmentedControl } from '../../src/components/ui/SegmentedControl';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { LoadError } from '../../src/components/ui/LoadError';
import { Modal } from '../../src/components/ui/Modal';
import { ActionSheet, RowMenuButton, type SheetAction } from '../../src/components/ui/ActionSheet';
import { FocusCard } from '../../src/components/ui/FocusCard';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { habitDraftFrom, habitUpdateFrom, type HabitDraft } from '../../src/lib/edit-forms';

export default function HabitsScreen() {
  const { colors, spacing, radii, isDark } = useTheme();
  const { t, locale, textAlign, rowDirection } = useTranslation();

  const [habits, setHabits] = useState<HabitWithScheduleDto[]>([]);
  const [filterType, setFilterType] = useState<'ALL' | 'POSITIVE' | 'UNWANTED'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  // New habit modal state
  const [newModalVisible, setNewModalVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<HabitType>('POSITIVE');
  const [newDesiredOutcome, setNewDesiredOutcome] = useState('');
  const [newTriggers, setNewTriggers] = useState('');
  const [newConsequences, setNewConsequences] = useState('');
  const [formError, setFormError] = useState('');

  // Edit & delete behind the row's menu
  const [sheetHabit, setSheetHabit] = useState<HabitWithScheduleDto | null>(null);
  const [editingHabit, setEditingHabit] = useState<HabitWithScheduleDto | null>(null);
  const [editDraft, setEditDraft] = useState<HabitDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Slip logging modal state (FR-HABIT-007)
  const [slipModalVisible, setSlipModalVisible] = useState(false);
  const [activeHabitForSlip, setActiveHabitForSlip] = useState<HabitWithScheduleDto | null>(null);
  const [slipTrigger, setSlipTrigger] = useState('');
  const [slipEmotion, setSlipEmotion] = useState('');
  const [slipRecovery, setSlipRecovery] = useState('');

  const loadHabits = useCallback(async () => {
    try {
      const res = await apiClient.habits.list();
      setHabits(res);
      setLoadFailed(false);
    } catch {
      // Offline fallback. If the cache had nothing, the list is unknown.
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHabits();
  }, [loadHabits]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadHabits();
  };

  // Quick 1-tap completion (FR-HABIT-005, FR-HABIT-010)
  const handleRecord = async (
    habitId: string,
    recordType: HabitRecordType,
    extra?: { contextNote?: string; emotionalState?: string; recoveryAction?: string }
  ) => {
    try {
      await apiClient.habits.records.create({
        habitDefinitionId: habitId,
        recordType,
        ...extra,
      });
      loadHabits();
    } catch {
      // Handled
    }
  };

  const handleCreateHabit = async () => {
    if (!newTitle.trim()) {
      setFormError(t('common.required'));
      return;
    }
    setFormError('');

    try {
      await apiClient.habits.create({
        title: newTitle.trim(),
        type: newType,
        desiredOutcome: newDesiredOutcome.trim() || undefined,
        cues: newTriggers.trim() || undefined,
        consequences: newConsequences.trim() || undefined,
      });
      setNewTitle('');
      setNewDesiredOutcome('');
      setNewTriggers('');
      setNewConsequences('');
      setNewModalVisible(false);
      loadHabits();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Error creating habit');
    }
  };

  const submitSlip = async () => {
    if (!activeHabitForSlip) return;
    await handleRecord(activeHabitForSlip.id, 'SLIP', {
      contextNote: slipTrigger.trim() || undefined,
      emotionalState: slipEmotion.trim() || undefined,
      recoveryAction: slipRecovery.trim() || undefined,
    });
    setSlipModalVisible(false);
    setSlipTrigger('');
    setSlipEmotion('');
    setSlipRecovery('');
    setActiveHabitForSlip(null);
  };

  const openHabitMenu = (habit: HabitWithScheduleDto) => setSheetHabit(habit);

  const openHabitEdit = (habit: HabitWithScheduleDto) => {
    setEditingHabit(habit);
    setEditDraft(habitDraftFrom(habit));
    setEditError('');
  };

  const closeHabitEdit = () => {
    setEditingHabit(null);
    setEditDraft(null);
    setEditError('');
  };

  const handleSaveHabitEdit = async () => {
    if (!editingHabit || !editDraft) return;
    if (!editDraft.title.trim()) {
      setEditError(t('common.required'));
      return;
    }
    setEditError('');
    setIsSavingEdit(true);
    try {
      await apiClient.habits.update(editingHabit.id, habitUpdateFrom(editDraft));
      closeHabitEdit();
      loadHabits();
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const deleteHabit = async (habit: HabitWithScheduleDto) => {
    try {
      await apiClient.habits.delete(habit.id);
      setHabits((prev) => prev.filter((item) => item.id !== habit.id));
      loadHabits();
    } catch {
      Alert.alert(t('common.error'), t('common.retry'));
    }
  };

  const confirmDeleteHabit = (habit: HabitWithScheduleDto) => {
    Alert.alert(t('habits.deleteHabit'), t('common.deleteWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void deleteHabit(habit) },
    ]);
  };

  const handleSheetAction = (key: string) => {
    const habit = sheetHabit;
    setSheetHabit(null);
    if (!habit) return;
    if (key === 'edit') openHabitEdit(habit);
    if (key === 'delete') confirmDeleteHabit(habit);
  };

  const habitActions: SheetAction[] = [
    { key: 'edit', label: t('habits.editHabit'), icon: 'edit' },
    { key: 'delete', label: t('habits.deleteHabit'), icon: 'trash', destructive: true },
  ];

  const filteredHabits = habits.filter((h) => {
    if (filterType === 'ALL') return true;
    return h.type === filterType;
  });

  // The habit that most needs attention today leads: not checked in yet, and
  // the weakest week behind it. The rest are rows under it.
  const doneToday = (habit: HabitWithScheduleDto): boolean => Boolean(habit.todayRecord);
  const pendingHabits = filteredHabits.filter((habit) => !doneToday(habit));
  const focusHabit =
    (pendingHabits.length > 0 ? pendingHabits : filteredHabits)
      .slice()
      .sort((a, b) => (a.trends?.consistency7Days ?? 0) - (b.trends?.consistency7Days ?? 0))[0] ?? null;
  const listHabits = focusHabit
    ? filteredHabits.filter((habit) => habit.id !== focusHabit.id)
    : filteredHabits;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.canvas }]}>
      <ScreenHeader />
      <ScrollView
        contentContainerStyle={[styles.content, { padding: spacing[4], paddingBottom: 80 }]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.action.primary}
          />
        }
      >
        {/* Header */}
        <View style={[styles.header, { flexDirection: rowDirection, marginBottom: spacing[3] }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text.primary, textAlign }]}>
              {t('habits.title')}
            </Text>
            <Text
              style={[
                styles.subtitle,
                { color: colors.text.secondary, textAlign, marginTop: 2 },
              ]}
            >
              {t('habits.total', { count: habits.length })}
            </Text>
          </View>
          <Button
            variant="primary"
            size="sm"
            onPress={() => setNewModalVisible(true)}
            accessibilityLabel={t('habits.newHabit')}
          >
            {t('habits.newHabit')}
          </Button>
        </View>

        {/* Permanent Medical Disclaimer (FR-HABIT-015): present, but small print
            rather than a card that competes with the habit under it. */}
        <Text
          style={[
            styles.disclaimerText,
            { color: colors.text.tertiary, textAlign, fontSize: 11.5, lineHeight: 16, marginBottom: spacing[3] },
          ]}
        >
          {t('habits.medicalDisclaimer')}
        </Text>

        {/* Filter */}
        <SegmentedControl
          options={[
            { value: 'ALL', label: t('habits.allHabits') },
            { value: 'POSITIVE', label: t('habits.positiveHabits') },
            { value: 'UNWANTED', label: t('habits.unwantedHabits') },
          ]}
          value={filterType}
          onChange={setFilterType}
          style={{ marginBottom: spacing[3] }}
        />

        {focusHabit ? (
          <FocusCard
            label={t('habits.focusLabel')}
            title={focusHabit.title}
            meta={[
              focusHabit.type === 'POSITIVE' ? t('habits.positive') : t('habits.unwanted'),
              focusHabit.trends
                ? `${t('habits.span7')} ${formatNumber(Math.round(focusHabit.trends.consistency7Days), locale)}%`
                : null,
              doneToday(focusHabit) ? t('habits.doneToday') : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            actionLabel={
              focusHabit.type === 'POSITIVE' ? t('habits.regularCompletion') : t('habits.resisted')
            }
            onAction={() =>
              handleRecord(
                focusHabit.id,
                focusHabit.type === 'POSITIVE' ? 'REGULAR_COMPLETION' : 'RESISTED_TRIGGER'
              )
            }
            onMenu={() => openHabitMenu(focusHabit)}
          />
        ) : null}

        {loadFailed && habits.length === 0 ? (
          <LoadError
            onRetry={() => {
              setIsLoading(true);
              void loadHabits();
            }}
          />
        ) : habits.length === 0 ? (
          <EmptyState
            iconName="habits"
            title={t('habits.noHabits')}
            description={t('habits.emptyDescription')}
            actionLabel={t('habits.newHabit')}
            onAction={() => setNewModalVisible(true)}
          />
        ) : filteredHabits.length === 0 ? (
          <EmptyState
            iconName="filter"
            title={t('habits.noHabits')}
            description={t('habits.type')}
            actionLabel={t('common.all')}
            onAction={() => setFilterType('ALL')}
          />
        ) : listHabits.length > 0 ? (
          <View>
            <Text
              style={[
                styles.sectionLabel,
                { color: colors.text.secondary, textAlign, marginBottom: spacing[2] },
              ]}
            >
              {t('habits.rowsHeading', { count: listHabits.length })}
            </Text>
            {listHabits.map((habit) => {
              const isPositive = habit.type === 'POSITIVE';
              const tr = habit.trends;

              return (
                <View
                  key={habit.id}
                  style={{
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border.subtle,
                    paddingVertical: spacing[3],
                  }}
                >
                  <View style={{ flexDirection: rowDirection, alignItems: 'center' }}>
                    <Text
                      style={[
                        styles.habitTitle,
                        { flex: 1, color: colors.text.primary, textAlign, fontWeight: '600' },
                      ]}
                      numberOfLines={2}
                    >
                      {habit.title}
                    </Text>
                    <RowMenuButton
                      label={t('common.actions')}
                      onPress={() => openHabitMenu(habit)}
                    />
                  </View>
                  <View
                    style={[
                      styles.actionRow,
                      { flexDirection: rowDirection, alignItems: 'center', marginTop: spacing[1] },
                    ]}
                  >
                    <Text style={[styles.rowMeta, { color: colors.text.tertiary, marginEnd: spacing[2] }]}>
                      {isPositive ? t('habits.positive') : t('habits.unwanted')}
                    </Text>
                    {tr ? (
                      <Text
                        style={[styles.rowMeta, { color: colors.text.tertiary, marginEnd: spacing[2] }]}
                      >
                        {t('habits.span7')} {formatNumber(Math.round(tr.consistency7Days), locale)}% ·{' '}
                        {t('habits.span30')} {formatNumber(Math.round(tr.consistency30Days), locale)}%
                      </Text>
                    ) : null}
                    {doneToday(habit) ? (
                      <Text style={[styles.rowMeta, { color: colors.action.primary }]}>
                        {t('habits.doneToday')}
                      </Text>
                    ) : null}
                  </View>

                  <View
                    style={[
                      styles.actionRow,
                      { flexDirection: rowDirection, marginTop: spacing[2] },
                    ]}
                  >
                    <Button
                      variant={isPositive ? 'primary' : 'secondary'}
                      size="sm"
                      onPress={() =>
                        handleRecord(
                          habit.id,
                          isPositive ? 'REGULAR_COMPLETION' : 'RESISTED_TRIGGER'
                        )
                      }
                      style={{ flex: 1, marginEnd: isPositive ? 0 : spacing[2] }}
                    >
                      {isPositive ? t('habits.regularCompletion') : t('habits.resisted')}
                    </Button>
                    {!isPositive ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onPress={() => {
                          setActiveHabitForSlip(habit);
                          setSlipModalVisible(true);
                        }}
                        style={{ flex: 1 }}
                      >
                        {t('habits.slip')}
                      </Button>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>

      {/* Constructive Slip Reflection Modal (FR-HABIT-007, FR-HABIT-008 - No Shame) */}
      <Modal
        visible={slipModalVisible}
        onClose={() => setSlipModalVisible(false)}
        title={t('habits.slipTitle')}
      >
        <Text
          style={[
            styles.slipHelpText,
            { color: colors.text.secondary, textAlign, marginBottom: spacing[3] },
          ]}
        >
          {activeHabitForSlip?.title}
        </Text>

        <Input
          label={t('habits.slipTrigger')}
          placeholder={t('habits.placeholderTrigger')}
          value={slipTrigger}
          onChangeText={setSlipTrigger}
          multiline
        />

        <Input
          label={t('habits.slipEmotion')}
          placeholder={t('habits.placeholderEmotion')}
          value={slipEmotion}
          onChangeText={setSlipEmotion}
        />

        <Input
          label={t('habits.slipRecovery')}
          placeholder={t('habits.placeholderRecovery')}
          value={slipRecovery}
          onChangeText={setSlipRecovery}
          multiline
        />

        <Button
          variant="primary"
          size="lg"
          onPress={submitSlip}
          style={{ marginTop: spacing[3] }}
        >
          {t('common.save')}
        </Button>
      </Modal>

      {/* Create Habit Modal */}
      <Modal
        visible={newModalVisible}
        onClose={() => setNewModalVisible(false)}
        title={t('habits.newHabit')}
      >
        <Input
          label={t('habits.habitTitle')}
          value={newTitle}
          onChangeText={setNewTitle}
          error={formError}
          autoFocus
        />

        <Text
          style={[
            styles.label,
            { color: colors.text.secondary, textAlign, marginBottom: spacing[1] },
          ]}
        >
          {t('habits.habitType')}
        </Text>
        <SegmentedControl
          options={[
            { value: 'POSITIVE', label: t('habits.positive') },
            { value: 'UNWANTED', label: t('habits.unwanted') },
          ]}
          value={newType}
          onChange={(val) => setNewType(val as HabitType)}
          style={{ marginBottom: spacing[3] }}
        />

        <Input
          label={t('habits.desiredOutcome')}
          placeholder={t('habits.placeholderOutcome')}
          value={newDesiredOutcome}
          onChangeText={setNewDesiredOutcome}
        />

        {newType === 'UNWANTED' ? (
          <>
            <Input
              label={t('habits.cues')}
              placeholder={t('habits.placeholderCues')}
              value={newTriggers}
              onChangeText={setNewTriggers}
              multiline
            />
            <Input
              label={t('habits.consequences')}
              placeholder={t('habits.placeholderRelapse')}
              value={newConsequences}
              onChangeText={setNewConsequences}
              multiline
            />
          </>
        ) : null}

        <Button
          variant="primary"
          size="lg"
          onPress={handleCreateHabit}
          style={{ marginTop: spacing[3] }}
        >
          {t('common.create')}
        </Button>
      </Modal>

      <ActionSheet
        visible={sheetHabit !== null}
        title={sheetHabit?.title}
        actions={habitActions}
        onSelect={handleSheetAction}
        onClose={() => setSheetHabit(null)}
      />

      {/* Edit Habit Modal */}
      <Modal visible={editingHabit !== null} onClose={closeHabitEdit} title={t('habits.editHabit')}>
        {editDraft ? (
          <>
            <Input
              label={t('habits.habitTitle')}
              value={editDraft.title}
              onChangeText={(value) => setEditDraft({ ...editDraft, title: value })}
              error={editError}
            />
            <Input
              label={t('habits.desiredOutcome')}
              placeholder={t('habits.placeholderOutcome')}
              value={editDraft.desiredOutcome}
              onChangeText={(value) => setEditDraft({ ...editDraft, desiredOutcome: value })}
            />
            <Input
              label={t('habits.cues')}
              placeholder={t('habits.placeholderCues')}
              value={editDraft.cues}
              onChangeText={(value) => setEditDraft({ ...editDraft, cues: value })}
              multiline
            />
            <Input
              label={t('habits.consequences')}
              placeholder={t('habits.placeholderRelapse')}
              value={editDraft.consequences}
              onChangeText={(value) => setEditDraft({ ...editDraft, consequences: value })}
              multiline
            />
            <Button
              variant="primary"
              size="lg"
              onPress={handleSaveHabitEdit}
              loading={isSavingEdit}
              style={{ marginTop: spacing[3] }}
            >
              {t('common.save')}
            </Button>
          </>
        ) : null}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  header: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
  },
  disclaimerCard: {
    borderWidth: 1,
    marginBottom: 16,
  },
  disclaimerRow: {
    alignItems: 'center',
  },
  rowMeta: {
    fontSize: 12,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  disclaimerText: {
    fontSize: 12,
    lineHeight: 18,
  },
  habitHeader: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  habitTitle: {
    fontSize: 16,
  },
  outcomeText: {
    fontSize: 13,
  },
  trendContainer: {
    width: '100%',
  },
  trendRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  trendLabel: {
    fontSize: 12,
  },
  trendValue: {
    fontSize: 13,
  },
  actionRow: {
    alignItems: 'center',
  },
  slipHelpText: {
    fontSize: 14,
    fontWeight: '500',
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
  },
});
