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
} from 'react-native';
import type {
  HabitWithScheduleDto,
  HabitType,
  HabitRecordType,
  HabitRollingTrends,
} from '@lifeos/contracts';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { SegmentedControl } from '../../src/components/ui/SegmentedControl';
import { ProgressBar } from '../../src/components/ui/ProgressBar';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { Modal } from '../../src/components/ui/Modal';
import { Icon } from '../../src/components/ui/Icon';

export default function HabitsScreen() {
  const { colors, spacing, radii, isDark } = useTheme();
  const { t, textAlign, rowDirection } = useTranslation();

  const [habits, setHabits] = useState<HabitWithScheduleDto[]>([]);
  const [filterType, setFilterType] = useState<'ALL' | 'POSITIVE' | 'UNWANTED'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // New habit modal state
  const [newModalVisible, setNewModalVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<HabitType>('POSITIVE');
  const [newDesiredOutcome, setNewDesiredOutcome] = useState('');
  const [newTriggers, setNewTriggers] = useState('');
  const [newConsequences, setNewConsequences] = useState('');
  const [formError, setFormError] = useState('');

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
    } catch {
      // Offline fallback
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

  const filteredHabits = habits.filter((h) => {
    if (filterType === 'ALL') return true;
    return h.type === filterType;
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.canvas }]}>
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
              {habits.length} {t('habits.title').toLowerCase()}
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

        {/* Permanent Medical Disclaimer Banner (FR-HABIT-015) — Compact & Balanced */}
        <View
          style={[
            styles.disclaimerCard,
            {
              backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.05)',
              borderColor: isDark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(2, 132, 199, 0.15)',
              borderRadius: radii.md,
              borderWidth: 1,
              padding: spacing[2.5],
              marginBottom: spacing[3],
            },
          ]}
        >
          <View style={[styles.disclaimerRow, { flexDirection: rowDirection, alignItems: 'flex-start' }]}>
            <View style={{ marginEnd: spacing[2], marginTop: 2 }}>
              <Icon name="info" size={14} color={colors.feedback.info} />
            </View>
            <Text
              style={[
                styles.disclaimerText,
                { color: colors.text.secondary, textAlign, flex: 1, fontSize: 11.5, lineHeight: 16 },
              ]}
            >
              {t('habits.medicalDisclaimer')}
            </Text>
          </View>
        </View>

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

        {/* Habit Cards */}
        {habits.length === 0 ? (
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
        ) : (
          filteredHabits.map((habit) => {
            const isPositive = habit.type === 'POSITIVE';
            const tr = habit.trends;

            return (
              <Card key={habit.id} style={{ marginBottom: spacing[2.5] }}>
                <View style={[styles.habitHeader, { flexDirection: rowDirection }]}>
                  <View style={{ flex: 1, marginEnd: spacing[2] }}>
                    <Text
                      style={[
                        styles.habitTitle,
                        { color: colors.text.primary, textAlign, fontWeight: '600' },
                      ]}
                    >
                      {habit.title}
                    </Text>
                    {habit.desiredOutcome ? (
                      <View style={[{ flexDirection: rowDirection, alignItems: 'center', marginTop: 4 }]}>
                        <Icon name="target" size={11} color={colors.text.secondary} />
                        <Text
                          style={[
                            styles.outcomeText,
                            { color: colors.text.secondary, marginStart: 4 },
                          ]}
                        >
                          {habit.desiredOutcome}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Badge
                    label={isPositive ? t('habits.positive') : t('habits.unwanted')}
                    variant={isPositive ? 'success' : 'warning'}
                  />
                </View>

                {/* Rolling Trends (FR-HABIT-009) */}
                {tr ? (
                  <View
                    style={[
                      styles.trendContainer,
                      {
                        backgroundColor: colors.bg.surfaceRaised,
                        borderRadius: radii.md,
                        padding: spacing[3],
                        marginVertical: spacing[3],
                      },
                    ]}
                  >
                    <View style={[styles.trendRow, { flexDirection: rowDirection }]}>
                      <Text style={[styles.trendLabel, { color: colors.text.secondary }]}>
                        {t('habits.consistency30d')}
                      </Text>
                      <Text
                        style={[
                          styles.trendValue,
                          { color: colors.text.primary, fontWeight: '700' },
                        ]}
                      >
                        {Math.round(tr.consistency30Days)}%
                      </Text>
                    </View>
                    <ProgressBar
                      progress={tr.consistency30Days}
                      height={6}
                      style={{ marginTop: spacing[1] }}
                    />
                  </View>
                ) : null}

                {/* Fast Action Buttons (<= 30s) */}
                <View
                  style={[
                    styles.actionRow,
                    { flexDirection: rowDirection, marginTop: spacing[2] },
                  ]}
                >
                  {isPositive ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onPress={() =>
                        handleRecord(habit.id, 'REGULAR_COMPLETION')
                      }
                      style={{ flex: 1 }}
                    >
                      {t('habits.regularCompletion')}
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        onPress={() =>
                          handleRecord(habit.id, 'RESISTED_TRIGGER')
                        }
                        style={{ flex: 1, marginEnd: spacing[2] }}
                      >
                        {t('habits.resisted')}
                      </Button>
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
                    </>
                  )}
                </View>
              </Card>
            );
          })
        )}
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
          placeholder="e.g. late night exhaustion, stress"
          value={slipTrigger}
          onChangeText={setSlipTrigger}
          multiline
        />

        <Input
          label={t('habits.slipEmotion')}
          placeholder="e.g. anxious, restless, bored"
          value={slipEmotion}
          onChangeText={setSlipEmotion}
        />

        <Input
          label={t('habits.slipRecovery')}
          placeholder="e.g. 5-minute walk, deep breathing"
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
          placeholder="e.g. clear mental focus"
          value={newDesiredOutcome}
          onChangeText={setNewDesiredOutcome}
        />

        {newType === 'UNWANTED' ? (
          <>
            <Input
              label={t('habits.cues')}
              placeholder="e.g. sitting on the couch after dinner"
              value={newTriggers}
              onChangeText={setNewTriggers}
              multiline
            />
            <Input
              label={t('habits.consequences')}
              placeholder="e.g. low energy, regret"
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
