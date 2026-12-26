// Life OS Mobile — Goals
// Standards: FR-GOAL-001..007, apple-design, animate-expo

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, ScrollView, RefreshControl, Alert } from 'react-native';
import {
  calculateNumericGoalProgress,
  type GoalDto,
  type GoalMetricType,
  type GoalStatus,
} from '@lifeos/contracts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../src/theme';
import { useTranslation } from '../../../src/lib/i18n';
import { apiClient } from '../../../src/services/api';
import {  formatDate, formatNumber, formatPercent } from '../../../src/lib/receipt-format';
import {
  Screen,
  PageHead,
  Card,
  CardHead,
  Row,
  Button,
  Pill,
  FilterRow,
  Progress,
  Sheet,
  Field,
  TextField,
  EmptyState,
  Loading,
  Figure,
} from '../../../src/components/design';
import { Target } from 'lucide-react-native';
import { emptyLink, goalDraftFrom, goalUpdateFrom, type GoalDraft, type LinkDraft } from '../../../src/lib/edit-forms';
import { contextMeta } from '../../../src/lib/connected';
import { EntityPicker } from '../../../src/components/connected/EntityPicker';
import { AreaFilter, matchesArea, useAreas, type AreaFilterValue } from '../../../src/components/connected/bits';
import { useCacheStamp } from '../../../src/lib/use-cache-stamp';
import { CachedAt } from '../../../src/components/ui/CachedAt';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { useLocalSearchParams, useRouter } from 'expo-router';

type MetricFilter = 'ALL' | 'NUMERIC' | 'TASK_AGGREGATE' | 'HABIT_CONSISTENCY';

export default function GoalsScreen() {
  const router = useRouter();
  const { quickAdd, focus, open: openToken } = useLocalSearchParams<{ quickAdd?: string; focus?: string; open?: string }>();
  const quickAddHandled = useRef(false);
  const { home } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, locale, textAlign, rowDirection } = useTranslation();

  const [goals, setGoals] = useState<GoalDto[]>([]);
  const cachedAt = useCacheStamp('goals.list', goals);
  const [metricFilter, setMetricFilter] = useState<MetricFilter>('ALL');
  const { areas } = useAreas();
  const [areaFilter, setAreaFilter] = useState<AreaFilterValue>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // A load that failed is not a list with nothing in it.
  const [loadFailed, setLoadFailed] = useState(false);

  // Create
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newMetricType, setNewMetricType] = useState<GoalMetricType>('NUMERIC');
  const [newInitialValue, setNewInitialValue] = useState('0');
  const [newTargetValue, setNewTargetValue] = useState('100');
  const [newUnit, setNewUnit] = useState('');
  const [newTargetDate, setNewTargetDate] = useState('');
  const [newArea, setNewArea] = useState<LinkDraft>(emptyLink);
  const [formError, setFormError] = useState('');

  // The record's one editor: progress, the fields, the status, and the only
  // place a goal is deleted.
  const [editingGoal, setEditingGoal] = useState<GoalDto | null>(null);
  const [editDraft, setEditDraft] = useState<GoalDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const loadGoals = useCallback(async () => {
    try {
      const res = await apiClient.goals.list({ limit: 100 });
      setGoals(res);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  const focusOpened = useRef<string | null>(null);
  useEffect(() => {
    if (!focus || !openToken || focusOpened.current === openToken) return;
    const target = goals.find((goal) => goal.id === focus);
    if (!target) return;
    focusOpened.current = openToken;
    setEditingGoal(target);
    setEditDraft(goalDraftFrom(target));
    setEditError('');
  }, [focus, openToken, goals]);

  useEffect(() => {
    if (quickAdd !== 'goal') {
      quickAddHandled.current = false;
      return;
    }
    if (quickAddHandled.current) return;
    quickAddHandled.current = true;
    setCreateOpen(true);
    router.setParams({ quickAdd: undefined });
  }, [quickAdd, router]);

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
        category: newCategory.trim() || undefined,
        metricType: newMetricType,
        initialValue: newMetricType === 'NUMERIC' ? parseFloat(newInitialValue) || 0 : undefined,
        currentValue: newMetricType === 'NUMERIC' ? parseFloat(newInitialValue) || 0 : undefined,
        targetValue: newMetricType === 'NUMERIC' ? parseFloat(newTargetValue) || 100 : undefined,
        unit: newUnit.trim() || undefined,
        targetDate: newTargetDate.trim() || undefined,
        areaId: newArea.id,
      } as never);
      setNewTitle('');
      setNewCategory('');
      setNewUnit('');
      setNewTargetDate('');
      setNewArea(emptyLink);
      setCreateOpen(false);
      loadGoals();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const openGoal = (goal: GoalDto) => {
    setEditingGoal(goal);
    setEditDraft(goalDraftFrom(goal));
    setEditError('');
  };

  const closeGoal = () => {
    setEditingGoal(null);
    setEditDraft(null);
    setEditError('');
  };

  const handleSaveEdit = async () => {
    if (!editingGoal || !editDraft) return;
    if (!editDraft.title.trim()) {
      setEditError(t('common.required'));
      return;
    }
    setEditError('');
    setIsSavingEdit(true);
    try {
      await apiClient.goals.update(editingGoal.id, goalUpdateFrom(editDraft));
      closeGoal();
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
      closeGoal();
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

  const progressOfGoal = (goal: GoalDto): number =>
    goal.metricType === 'NUMERIC'
      ? calculateNumericGoalProgress(goal.currentValue ?? 0, goal.initialValue ?? 0, goal.targetValue ?? 100)
      : goal.progressPercentage;

  // Numbers go through the shared formatter so a five-figure target keeps its
  // thousands separators: "62,000 / 100,000", not "62000 / 100000". No bidi
  // isolate here: "6 / 24 كتاب" already reads current-then-target in Arabic,
  // and isolating it made the fraction jump to the other side of the date.
  const fractionOfGoal = (goal: GoalDto): string | null => {
    if (goal.metricType !== 'NUMERIC' || goal.targetValue === null || goal.targetValue === undefined) return null;
    const unit = (goal.unit || '').trim();
    // A goal measured in percent has no fraction to show: "62 / 100 %" reads as
    // sixty-two over one hundred percent. It says "62%" and nothing else.
    if (unit === '%') return formatPercent(goal.currentValue ?? 0, locale);
    const values = `${formatNumber(goal.currentValue ?? 0, locale)} / ${formatNumber(goal.targetValue, locale)}`;
    return unit ? `${values} ${unit}` : values;
  };

  // The fraction already carries the unit, so the bare percentage is only
  // there for the goals that have no numbers of their own.
  const metaForGoal = (goal: GoalDto): string => {
    const fraction = fractionOfGoal(goal);
    return [
      fraction ?? formatPercent(progressOfGoal(goal), locale),
      goal.targetDate ? formatDate(goal.targetDate, locale) : null,
      contextMeta(goal),
    ]
      .filter(Boolean)
      .join(' · ');
  };

  const metricLabel = (goal: GoalDto): string =>
    goal.metricType === 'NUMERIC'
      ? t('goals.badgeNumeric')
      : goal.metricType === 'TASK_AGGREGATE'
        ? t('goals.badgeTasks')
        : t('goals.badgeHabits');

  const filteredGoals = goals.filter(
    (g) =>
      matchesArea(g, areaFilter) &&
      (metricFilter === 'ALL' ? g.status !== 'ARCHIVED' : g.metricType === metricFilter)
  );

  // One focus per screen: the active goal closest to being reached.
  const reachable = goals
    .filter((goal) => goal.status === 'ACTIVE' && progressOfGoal(goal) < 100)
    .slice()
    .sort((a, b) => progressOfGoal(b) - progressOfGoal(a));
  const focusGoal = reachable[0] ?? goals.filter((goal) => goal.status === 'ACTIVE')[0] ?? null;
  const listGoals = filteredGoals.filter((goal) => goal.id !== focusGoal?.id);

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />}
      >
        <PageHead
          title={t('goals.title')}
          icon={<Target size={20} />}
          tone="purple"
          action={<Button tone="purple" label={t('goals.newGoal')} onPress={() => setCreateOpen(true)} />}
        />
        <CachedAt cachedAt={cachedAt} style={{ color: home.textMuted, textAlign }} />

        <FilterRow>
          {(['ALL', 'NUMERIC', 'TASK_AGGREGATE', 'HABIT_CONSISTENCY'] as const).map((value) => (
            <Pill
              key={value}
              label={
                value === 'ALL'
                  ? t('common.all')
                  : value === 'NUMERIC'
                    ? t('goals.numeric')
                    : value === 'TASK_AGGREGATE'
                      ? t('goals.taskAggregate')
                      : t('goals.habitConsistency')
              }
              active={metricFilter === value}
              onPress={() => setMetricFilter(value)}
            />
          ))}
        </FilterRow>

        <AreaFilter value={areaFilter} onChange={setAreaFilter} areas={areas} />

        {isLoading ? (
          <Loading />
        ) : loadFailed && goals.length === 0 ? (
          <Card>
            <EmptyState title={t('common.loadFailed')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void loadGoals()} />
            </View>
          </Card>
        ) : goals.length === 0 ? (
          <Card>
            <EmptyState title={t('goals.emptyTitle')} description={t('goals.emptyDescription')} />
            <View style={{ marginTop: 12 }}>
              <Button tone="purple" label={t('goals.newGoal')} onPress={() => setCreateOpen(true)} />
            </View>
          </Card>
        ) : (
          <>
            {focusGoal ? (
              <Card label={t('goals.focusLabel')}>
                <CardHead
                  title={t('goals.focusLabel')}
                  icon={<Target size={17} />}
                  tone="purple"
                />
                <Row
                  first
                  title={focusGoal.title}
                  meta={metaForGoal(focusGoal)}
                  progress={progressOfGoal(focusGoal)}
                  progressTone="purple"
                  chip={<Pill label={metricLabel(focusGoal)} />}
                  onOpen={() => router.push(`/goal/${focusGoal.id}` as never)}
                />
                <View style={{ flexDirection: rowDirection, gap: 8, marginTop: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Button tone="purple" label={t('goals.updateProgress')} onPress={() => openGoal(focusGoal)} />
                  </View>
                </View>
              </Card>
            ) : null}

            {filteredGoals.length === 0 ? (
              <Card>
                <EmptyState title={t('goals.emptyTitle')} description={t('goals.filterByMetricType')} />
                <View style={{ marginTop: 12 }}>
                  <Button label={t('common.all')} variant="secondary" onPress={() => setMetricFilter('ALL')} />
                </View>
              </Card>
            ) : listGoals.length === 0 ? null : (
              <Card>
                <CardHead
                  title={t('goals.rowsHeading', { count: listGoals.length })}
                  icon={<Target size={17} />}
                  tone="purple"
                />
                {(
                  listGoals.map((goal, index) => (
                    <Row
                      key={goal.id}
                      first={index === 0}
                      title={goal.title}
                      meta={metaForGoal(goal)}
                      progress={progressOfGoal(goal)}
                      progressTone="purple"
                      chip={<Pill label={metricLabel(goal)} />}
                      onOpen={() => router.push(`/goal/${goal.id}` as never)}
                    />
                  ))
                )}
              </Card>
            )}
          </>
        )}
      </ScrollView>

      {/* create */}
      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('goals.newGoal')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button label={t('common.cancel')} variant="secondary" onPress={() => setCreateOpen(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button tone="purple" label={t('common.create')} onPress={() => void handleCreateGoal()} />
            </View>
          </>
        }
      >
        <Field label={t('goals.goalTitle')}>
          <TextField value={newTitle} onChangeText={setNewTitle} placeholder={t('goals.placeholderTitle')} autoFocus />
        </Field>
        <Field label={t('goals.category')}>
          <TextField
            value={newCategory}
            onChangeText={setNewCategory}
            placeholder={t('goals.placeholderCategory')}
          />
        </Field>
        <Field label={t('goals.metricType')}>
          <View style={{ flexDirection: rowDirection, gap: 8 }}>
            {(['NUMERIC', 'TASK_AGGREGATE', 'HABIT_CONSISTENCY'] as const).map((value) => (
              <Pill
                key={value}
                label={
                  value === 'NUMERIC'
                    ? t('goals.badgeNumeric')
                    : value === 'TASK_AGGREGATE'
                      ? t('goals.badgeTasks')
                      : t('goals.badgeHabits')
                }
                active={newMetricType === value}
                onPress={() => setNewMetricType(value)}
              />
            ))}
          </View>
        </Field>
        {newMetricType === 'NUMERIC' ? (
          <>
            <View style={{ flexDirection: rowDirection, gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Field label={t('goals.initialValue')}>
                  <TextField
                    value={newInitialValue}
                    onChangeText={setNewInitialValue}
                    keyboardType="numeric"
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label={t('goals.targetValue')}>
                  <TextField
                    value={newTargetValue}
                    onChangeText={setNewTargetValue}
                    keyboardType="numeric"
                  />
                </Field>
              </View>
            </View>
            <Field label={t('goals.unit')}>
              <TextField
                value={newUnit}
                onChangeText={setNewUnit}
                placeholder={t('goals.placeholderUnit')}
              />
            </Field>
          </>
        ) : null}
        <Field label={t('goals.targetDate')}>
          <TextField
            value={newTargetDate}
            onChangeText={setNewTargetDate}
            placeholder={t('common.datePlaceholder')}
          />
        </Field>
        <EntityPicker label={t('connected.link.area')} type="area" value={newArea} onChange={setNewArea} />
        {formError ? <Text style={{ color: home.danger, fontSize: 12 }}>{formError}</Text> : null}
      </Sheet>

      {/* the record's editor */}
      <Sheet
        open={!!editingGoal}
        onClose={closeGoal}
        title={editingGoal?.title ?? t('goals.editGoal')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button
                label={t('goals.deleteGoal')}
                variant="danger"
                onPress={() => editingGoal && confirmDeleteGoal(editingGoal)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button tone="purple" label={t('common.save')} disabled={isSavingEdit} onPress={() => void handleSaveEdit()} />
            </View>
          </>
        }
      >
        {editingGoal ? (
          <>
            <View style={{ flexDirection: rowDirection, gap: 24 }}>
              <Figure label={t('goals.progress')} value={`${Math.round(progressOfGoal(editingGoal))}%`} />
            </View>
            <Progress value={progressOfGoal(editingGoal)} />

            {editingGoal.milestones && editingGoal.milestones.length > 0 ? (
              <View style={{ gap: 4 }}>
                <Text style={{ color: home.textSecondary, fontSize: 12, fontWeight: '600', textAlign }}>
                  {t('goals.milestones')}
                </Text>
                {editingGoal.milestones.map((milestone) => (
                  <Text
                    key={milestone.id}
                    style={{
                      color: milestone.isCompleted ? home.textMuted : home.textPrimary,
                      fontSize: 12.5,
                      textAlign,
                    }}
                  >
                    {milestone.isCompleted ? '✓ ' : '• '}
                    {milestone.title}
                  </Text>
                ))}
              </View>
            ) : null}

            {editDraft ? (
              <>
                <Field label={t('goals.goalTitle')}>
                  <TextField
                    value={editDraft.title}
                    onChangeText={(next) => setEditDraft({ ...editDraft, title: next })}
                  />
                </Field>
                <Field label={t('goals.category')}>
                  <TextField
                    value={editDraft.category}
                    onChangeText={(next) => setEditDraft({ ...editDraft, category: next })}
                    placeholder={t('goals.placeholderCategory')}
                  />
                </Field>
                {editingGoal.metricType === 'NUMERIC' ? (
                  <>
                    <View style={{ flexDirection: rowDirection, gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Field label={t('goals.currentValue')}>
                          <TextField
                            value={editDraft.currentValue}
                            onChangeText={(next) => setEditDraft({ ...editDraft, currentValue: next })}
                            keyboardType="numeric"
                          />
                        </Field>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Field label={t('goals.targetValue')}>
                          <TextField
                            value={editDraft.targetValue}
                            onChangeText={(next) => setEditDraft({ ...editDraft, targetValue: next })}
                            keyboardType="numeric"
                          />
                        </Field>
                      </View>
                    </View>
                    <Field label={t('goals.unit')}>
                      <TextField
                        value={editDraft.unit}
                        onChangeText={(next) => setEditDraft({ ...editDraft, unit: next })}
                        placeholder={t('goals.placeholderUnit')}
                      />
                    </Field>
                  </>
                ) : null}
                <Field label={t('goals.targetDate')}>
                  <TextField
                    value={editDraft.targetDate}
                    onChangeText={(next) => setEditDraft({ ...editDraft, targetDate: next })}
                    placeholder={t('common.datePlaceholder')}
                  />
                </Field>
                <Field label={t('common.status')}>
                  <View style={{ flexDirection: rowDirection, gap: 8 }}>
                    {(['ACTIVE', 'COMPLETED', 'ARCHIVED'] as const).map((value) => (
                      <Pill
                        key={value}
                        label={
                          value === 'ACTIVE'
                            ? t('status.active')
                            : value === 'COMPLETED'
                              ? t('status.completed')
                              : t('status.archived')
                        }
                        active={editDraft.status === value}
                        onPress={() => setEditDraft({ ...editDraft, status: value as GoalStatus })}
                      />
                    ))}
                  </View>
                </Field>
                <EntityPicker label={t('connected.link.area')} type="area" value={editDraft.area} onChange={(area) => setEditDraft({ ...editDraft, area })} />
                {editError ? <Text style={{ color: home.danger, fontSize: 12 }}>{editError}</Text> : null}
              </>
            ) : null}
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
