// Life OS Mobile — Strategic Goals View
// Standards: FR-GOAL-001..007, apple-design, animate-expo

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
import {
  calculateNumericGoalProgress,
  type GoalDto,
  type GoalMetricType,
  type GoalStatus,
} from '@lifeos/contracts';
import { useTheme } from '../src/theme';
import { useTranslation } from '../src/lib/i18n';
import { apiClient } from '../src/services/api';
import { Card } from '../src/components/ui/Card';
import { FocusCard } from '../src/components/ui/FocusCard';
import { formatDate, formatNumber } from '../src/lib/receipt-format';
import { Badge } from '../src/components/ui/Badge';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';
import { SegmentedControl } from '../src/components/ui/SegmentedControl';
import { ProgressBar } from '../src/components/ui/ProgressBar';
import { EmptyState } from '../src/components/ui/EmptyState';
import { LoadError } from '../src/components/ui/LoadError';
import { Modal } from '../src/components/ui/Modal';
import { ActionSheet, RowMenuButton, type SheetAction } from '../src/components/ui/ActionSheet';
import { Icon } from '../src/components/ui/Icon';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import { goalDraftFrom, goalUpdateFrom, type GoalDraft } from '../src/lib/edit-forms';

export default function GoalsScreen() {
  const { colors, spacing, radii } = useTheme();
  const { t, locale, textAlign, rowDirection, isRTL } = useTranslation();

  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [metricFilter, setMetricFilter] = useState<'ALL' | 'NUMERIC' | 'TASK_AGGREGATE' | 'HABIT_CONSISTENCY'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  // New Goal modal state
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newMetricType, setNewMetricType] = useState<GoalMetricType>('NUMERIC');
  const [newInitialValue, setNewInitialValue] = useState('0');
  const [newTargetValue, setNewTargetValue] = useState('100');
  const [newUnit, setNewUnit] = useState('');
  const [newTargetDate, setNewTargetDate] = useState('');
  const [formError, setFormError] = useState('');

  // Edit & delete behind the card's menu
  const [sheetGoal, setSheetGoal] = useState<GoalDto | null>(null);
  const [editingGoal, setEditingGoal] = useState<GoalDto | null>(null);
  const [editDraft, setEditDraft] = useState<GoalDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Update progress modal state
  const [updateModalVisible, setUpdateModalVisible] = useState(false);
  const [selectedGoalForUpdate, setSelectedGoalForUpdate] = useState<GoalDto | null>(null);
  const [updatedValue, setUpdatedValue] = useState('');

  const loadGoals = useCallback(async () => {
    try {
      const res = await apiClient.goals.list();
      setGoals(res);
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
    loadGoals();
  }, [loadGoals]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadGoals();
  };

  const handleCreateGoal = async () => {
    if (!newTitle.trim()) {
      setFormError(t('common.required'));
      return;
    }
    setFormError('');

    try {
      await apiClient.goals.create({
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
        category: newCategory.trim() || undefined,
        metricType: newMetricType,
        initialValue: newMetricType === 'NUMERIC' ? parseFloat(newInitialValue) || 0 : undefined,
        currentValue: newMetricType === 'NUMERIC' ? parseFloat(newInitialValue) || 0 : undefined,
        targetValue: newMetricType === 'NUMERIC' ? parseFloat(newTargetValue) || 100 : undefined,
        unit: newUnit.trim() || undefined,
        targetDate: newTargetDate.trim() || undefined,
      });
      setNewTitle('');
      setNewDescription('');
      setNewCategory('');
      setNewUnit('');
      setNewTargetDate('');
      setCreateModalVisible(false);
      loadGoals();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Error creating goal');
    }
  };

  const handleUpdateProgress = async () => {
    if (!selectedGoalForUpdate) return;
    const val = parseFloat(updatedValue);
    if (isNaN(val)) return;

    try {
      await apiClient.goals.update(selectedGoalForUpdate.id, {
        currentValue: val,
      });
      setUpdateModalVisible(false);
      setSelectedGoalForUpdate(null);
      setUpdatedValue('');
      loadGoals();
    } catch {
      // Handled
    }
  };

  const openGoalMenu = (goal: GoalDto) => setSheetGoal(goal);

  const openGoalEdit = (goal: GoalDto) => {
    setEditingGoal(goal);
    setEditDraft(goalDraftFrom(goal));
    setEditError('');
  };

  const closeGoalEdit = () => {
    setEditingGoal(null);
    setEditDraft(null);
    setEditError('');
  };

  const handleSaveGoalEdit = async () => {
    if (!editingGoal || !editDraft) return;
    if (!editDraft.title.trim()) {
      setEditError(t('common.required'));
      return;
    }
    setEditError('');
    setIsSavingEdit(true);
    try {
      await apiClient.goals.update(editingGoal.id, goalUpdateFrom(editDraft));
      closeGoalEdit();
      loadGoals();
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const deleteGoal = async (goal: GoalDto) => {
    try {
      await apiClient.goals.delete(goal.id);
      setGoals((prev) => prev.filter((item) => item.id !== goal.id));
      loadGoals();
    } catch {
      Alert.alert(t('common.error'), t('common.retry'));
    }
  };

  const confirmDeleteGoal = (goal: GoalDto) => {
    Alert.alert(t('goals.deleteGoal'), t('common.deleteWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void deleteGoal(goal) },
    ]);
  };

  const handleSheetAction = (key: string) => {
    const goal = sheetGoal;
    setSheetGoal(null);
    if (!goal) return;
    if (key === 'edit') openGoalEdit(goal);
    if (key === 'delete') confirmDeleteGoal(goal);
  };

  const goalActions: SheetAction[] = [
    { key: 'edit', label: t('goals.editGoal'), icon: 'edit' },
    { key: 'delete', label: t('goals.deleteGoal'), icon: 'trash', destructive: true },
  ];

  const filteredGoals = goals.filter((g) => {
    if (metricFilter === 'ALL') return g.status !== 'ARCHIVED';
    return g.metricType === metricFilter;
  });

  const progressOfGoal = (goal: (typeof goals)[number]): number =>
    goal.metricType === 'NUMERIC'
      ? calculateNumericGoalProgress(goal.currentValue ?? 0, goal.initialValue ?? 0, goal.targetValue ?? 100)
      : goal.progressPercentage;

  // Numbers go through the shared formatter so a five-figure target keeps its
  // thousands separators: "62,000 / 100,000", not "62000 / 100000".
  const fractionOfGoal = (goal: (typeof goals)[number]): string | null =>
    goal.metricType === 'NUMERIC' && goal.targetValue !== null && goal.targetValue !== undefined
      ? `${formatNumber(goal.currentValue ?? 0, locale)} / ${formatNumber(goal.targetValue, locale)} ${goal.unit || ''}`.trim()
      : null;

  const metaForGoal = (goal: (typeof goals)[number]): string =>
    [fractionOfGoal(goal), goal.targetDate ? formatDate(goal.targetDate, locale) : null]
      .filter(Boolean)
      .join(' · ');

  // One focus per screen: the active goal closest to being reached.
  const reachable = goals
    .filter((goal) => goal.status === 'ACTIVE' && progressOfGoal(goal) < 100)
    .slice()
    .sort((a, b) => progressOfGoal(b) - progressOfGoal(a));
  const focusGoal = reachable[0] ?? goals.filter((goal) => goal.status === 'ACTIVE')[0] ?? null;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.canvas }]}>
      <ScreenHeader
        title={t('goals.title')}
        action={
          <Button
            variant="secondary"
            size="sm"
            onPress={() => setCreateModalVisible(true)}
            accessibilityLabel={t('goals.newGoal')}
          >
            {t('common.add')}
          </Button>
        }
      />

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
        {/* Metric Filter */}
        <SegmentedControl
          options={[
            { value: 'ALL', label: t('common.all') },
            { value: 'NUMERIC', label: t('goals.numeric') },
            { value: 'TASK_AGGREGATE', label: t('goals.taskAggregate') },
            { value: 'HABIT_CONSISTENCY', label: t('goals.habitConsistency') },
          ]}
          value={metricFilter}
          onChange={(val) => setMetricFilter(val as typeof metricFilter)}
          style={{ marginBottom: spacing[4] }}
        />

        {/* Goals List */}
        {focusGoal ? (
          <FocusCard
            label={t('goals.focusLabel')}
            title={focusGoal.title}
            meta={metaForGoal(focusGoal)}
            actionLabel={t('goals.updateProgress')}
            onAction={() => {
              setSelectedGoalForUpdate(focusGoal);
              setUpdateModalVisible(true);
            }}
            onMenu={() => openGoalMenu(focusGoal)}
          />
        ) : null}

        {loadFailed && goals.length === 0 ? (
          <LoadError
            onRetry={() => {
              setIsLoading(true);
              void loadGoals();
            }}
          />
        ) : goals.length === 0 ? (
          <EmptyState
            iconName="target"
            title={t('goals.emptyTitle')}
            description={t('goals.emptyDescription')}
            actionLabel={t('goals.newGoal')}
            onAction={() => setCreateModalVisible(true)}
          />
        ) : filteredGoals.length === 0 ? (
          <EmptyState
            iconName="filter"
            title={t('goals.emptyTitle')}
            description={t('goals.filterByMetricType')}
            actionLabel={t('common.all')}
            onAction={() => setMetricFilter('ALL')}
          />
        ) : (
          filteredGoals
            .filter((goal) => goal.id !== focusGoal?.id)
            .map((goal) => {
            const current = goal.currentValue ?? 0;
            const initial = goal.initialValue ?? 0;
            const target = goal.targetValue ?? 100;
            const progressPct =
              goal.metricType === 'NUMERIC'
                ? calculateNumericGoalProgress(current, initial, target)
                : current;

            return (
              <Card key={goal.id} style={styles.goalCard}>
                <View style={[styles.goalHeader, { flexDirection: rowDirection }]}>
                  <View style={{ flex: 1, marginEnd: spacing[2] }}>
                    <Text
                      style={[
                        styles.goalTitle,
                        { color: colors.text.primary, textAlign, fontWeight: '700' },
                      ]}
                    >
                      {goal.title.replace(/-/g, '\u2011')}
                    </Text>
                    {goal.category ? (
                      <View style={[{ flexDirection: rowDirection, alignItems: 'center', marginTop: 4 }]}>
                        <Icon name="pin" size={11} color={colors.text.secondary} />
                        <Text
                          style={[
                            styles.categoryText,
                            { color: colors.text.secondary, marginStart: 4 },
                          ]}
                        >
                          {goal.category}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Badge
                    label={
                      goal.metricType === 'NUMERIC'
                        ? t('goals.badgeNumeric')
                        : goal.metricType === 'TASK_AGGREGATE'
                        ? t('goals.badgeTasks')
                        : t('goals.badgeHabits')
                    }
                    variant="info"
                  />
                  <RowMenuButton
                    label={t('common.actions')}
                    onPress={() => openGoalMenu(goal)}
                  />
                </View>

                {/* Progress calculation (FR-GOAL-003) */}
                <View style={styles.progressSection}>
                  <View style={[styles.progressHeader, { flexDirection: rowDirection }]}>
                    <Text style={[styles.progressLabel, { color: colors.text.secondary }]}>
                      {goal.metricType === 'NUMERIC' ? fractionOfGoal(goal) : `${progressPct}%`}
                    </Text>
                    <Text style={[styles.progressValue, { color: colors.action.primary }]}>
                      {progressPct}%
                    </Text>
                  </View>
                  <ProgressBar progress={progressPct} style={{ marginTop: spacing[1] }} />
                </View>

                {/* Milestones list (FR-GOAL-006) */}
                {goal.milestones && goal.milestones.length > 0 ? (
                  <View style={styles.milestonesSection}>
                    <View style={[{ flexDirection: rowDirection, alignItems: 'center', marginBottom: 6 }]}>
                      <Icon name="target" size={13} color={colors.text.secondary} />
                      <Text style={[styles.milestonesTitle, { color: colors.text.secondary, marginStart: 4 }]}>
                        {t('projects.milestones')} ({goal.milestones.length})
                      </Text>
                    </View>
                    {goal.milestones.map((m) => (
                      <View key={m.id} style={[styles.milestoneItem, { flexDirection: rowDirection, alignItems: 'center' }]}>
                        <View style={{ marginEnd: 6 }}>
                          {m.isCompleted ? (
                            <Icon name="check" size={12} color={colors.feedback.success} strokeWidth={3} />
                          ) : (
                            <View style={{ width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: colors.border.strong }} />
                          )}
                        </View>
                        <Text
                          style={[
                            styles.milestoneText,
                            {
                              color: m.isCompleted ? colors.text.tertiary : colors.text.primary,
                              textAlign,
                              flex: 1,
                            },
                          ]}
                        >
                          {m.title}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* Quick Progress Update button for numeric goals */}
                {goal.metricType === 'NUMERIC' ? (
                  <View style={[styles.cardFooter, { flexDirection: rowDirection, marginTop: spacing[3] }]}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onPress={() => {
                        setSelectedGoalForUpdate(goal);
                        setUpdatedValue(String(current));
                        setUpdateModalVisible(true);
                      }}
                    >
                      {t('goals.updateProgress')}
                    </Button>
                  </View>
                ) : null}
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Create Goal Modal */}
      <Modal
        visible={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        title={t('goals.newGoal')}
      >
        <Input
          label={t('goals.goalTitle')}
          value={newTitle}
          onChangeText={setNewTitle}
          placeholder={t('goals.placeholderTitle')}
          error={formError}
          containerStyle={{ marginBottom: spacing[3] }}
        />
        <Input
          label={t('goals.category')}
          value={newCategory}
          onChangeText={setNewCategory}
          placeholder={t('goals.placeholderCategory')}
          containerStyle={{ marginBottom: spacing[3] }}
        />
        <SegmentedControl
          options={[
            { value: 'NUMERIC', label: t('goals.metricNumeric') },
            { value: 'TASK_AGGREGATE', label: t('projects.tasks') },
            { value: 'HABIT_CONSISTENCY', label: t('habits.title') },
          ]}
          value={newMetricType}
          onChange={(val) => setNewMetricType(val as GoalMetricType)}
          style={{ marginBottom: spacing[3] }}
        />
        {newMetricType === 'NUMERIC' ? (
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing[3] }}>
            <Input
              label={t('goals.targetValue')}
              value={newTargetValue}
              onChangeText={setNewTargetValue}
              keyboardType="numeric"
              containerStyle={{ flex: 1 }}
            />
            <Input
              label={t('goals.unit')}
              value={newUnit}
              onChangeText={setNewUnit}
              placeholder={t('goals.placeholderUnit')}
              containerStyle={{ flex: 1 }}
            />
          </View>
        ) : null}
        <Input
          label={t('goals.targetDate')}
          value={newTargetDate}
          onChangeText={setNewTargetDate}
          placeholder={t('common.datePlaceholder')}
          containerStyle={{ marginBottom: spacing[4] }}
        />
        <Button variant="primary" size="lg" onPress={handleCreateGoal}>
          {t('common.save')}
        </Button>
      </Modal>

      {/* Update Progress Modal */}
      <Modal
        visible={updateModalVisible}
        onClose={() => setUpdateModalVisible(false)}
        title={t('goals.updateProgress')}
      >
        <Input
          label={t('goals.currentValue')}
          value={updatedValue}
          onChangeText={setUpdatedValue}
          keyboardType="numeric"
          containerStyle={{ marginBottom: spacing[4] }}
        />
        <Button variant="primary" size="lg" onPress={handleUpdateProgress}>
          {t('common.save')}
        </Button>
      </Modal>

      <ActionSheet
        visible={sheetGoal !== null}
        title={sheetGoal?.title}
        actions={goalActions}
        onSelect={handleSheetAction}
        onClose={() => setSheetGoal(null)}
      />

      {/* Edit Goal Modal — the fields the web editor has, including status */}
      <Modal visible={editingGoal !== null} onClose={closeGoalEdit} title={t('goals.editGoal')}>
        {editDraft ? (
          <>
            <Input
              label={t('goals.goalTitle')}
              value={editDraft.title}
              onChangeText={(value) => setEditDraft({ ...editDraft, title: value })}
              error={editError}
              containerStyle={{ marginBottom: spacing[3] }}
            />
            <Input
              label={t('goals.category')}
              value={editDraft.category}
              onChangeText={(value) => setEditDraft({ ...editDraft, category: value })}
              placeholder={t('goals.placeholderCategory')}
              containerStyle={{ marginBottom: spacing[3] }}
            />
            {editingGoal?.metricType === 'NUMERIC' ? (
              <>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing[3] }}>
                  <Input
                    label={t('goals.currentValue')}
                    value={editDraft.currentValue}
                    onChangeText={(value) => setEditDraft({ ...editDraft, currentValue: value })}
                    keyboardType="numeric"
                    containerStyle={{ flex: 1 }}
                  />
                  <Input
                    label={t('goals.targetValue')}
                    value={editDraft.targetValue}
                    onChangeText={(value) => setEditDraft({ ...editDraft, targetValue: value })}
                    keyboardType="numeric"
                    containerStyle={{ flex: 1 }}
                  />
                </View>
                <Input
                  label={t('goals.unit')}
                  value={editDraft.unit}
                  onChangeText={(value) => setEditDraft({ ...editDraft, unit: value })}
                  placeholder={t('goals.placeholderUnit')}
                  containerStyle={{ marginBottom: spacing[3] }}
                />
              </>
            ) : null}
            <Input
              label={t('goals.targetDate')}
              value={editDraft.targetDate}
              onChangeText={(value) => setEditDraft({ ...editDraft, targetDate: value })}
              placeholder={t('common.datePlaceholder')}
              containerStyle={{ marginBottom: spacing[3] }}
            />
            <SegmentedControl
              options={[
                { value: 'ACTIVE', label: t('status.active') },
                { value: 'COMPLETED', label: t('status.completed') },
                { value: 'ARCHIVED', label: t('status.archived') },
              ]}
              value={editDraft.status}
              onChange={(val) => setEditDraft({ ...editDraft, status: val as GoalStatus })}
              style={{ marginBottom: spacing[4] }}
            />
            <Button variant="primary" size="lg" onPress={handleSaveGoalEdit} loading={isSavingEdit}>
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
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  screenTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  content: {
    flexGrow: 1,
  },
  goalCard: {
    marginBottom: 16,
  },
  goalHeader: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  goalTitle: {
    fontSize: 16,
  },
  categoryText: {
    fontSize: 13,
  },
  progressSection: {
    marginTop: 12,
  },
  progressHeader: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  progressLabel: {
    fontSize: 12,
  },
  progressValue: {
    fontSize: 12,
    fontWeight: '600',
  },
  milestonesSection: {
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E8F0',
  },
  milestonesTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  milestoneItem: {
    alignItems: 'center',
    marginTop: 2,
  },
  milestoneText: {
    fontSize: 13,
  },
  cardFooter: {
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
});
