// Life OS Mobile — Home Screen
// Standards: FR-HOME-001..006, NFR-A11Y-002, apple-design, animate-expo

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import type {
  DailyPlanningSnapshotDto,
  TaskDto,
  HabitWithScheduleDto,
} from '@lifeos/contracts';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { ProgressBar } from '../../src/components/ui/ProgressBar';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { Modal } from '../../src/components/ui/Modal';
import { Icon } from '../../src/components/ui/Icon';

export default function HomeScreen() {
  const router = useRouter();
  const { colors, spacing, radii, typography, isDark } = useTheme();
  const { t, textAlign, rowDirection, isRTL } = useTranslation();

  const [snapshot, setSnapshot] = useState<DailyPlanningSnapshotDto | null>(null);
  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [habits, setHabits] = useState<HabitWithScheduleDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [quickCaptureVisible, setQuickCaptureVisible] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [snapRes, tasksRes, habitsRes] = await Promise.all([
        apiClient.home.getSnapshot().catch(() => null),
        apiClient.tasks.list().catch(() => []),
        apiClient.habits.list().catch(() => []),
      ]);

      if (snapRes) setSnapshot(snapRes);
      setTasks(tasksRes);
      setHabits(habitsRes);
    } catch {
      // Offline or network error handled gracefully
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadData();
  };

  // Calculations
  const todayStr = new Date().toISOString().slice(0, 10);
  const overdueTasks = tasks.filter(
    (task) =>
      task.dueDate &&
      task.dueDate < todayStr &&
      task.status !== 'DONE' &&
      task.status !== 'CANCELLED'
  );

  const todayPriorities = tasks
    .filter(
      (task) =>
        task.dueDate === todayStr || task.priority === 'P1_URGENT' || task.priority === 'P2_HIGH'
    )
    .slice(0, 5);

  const pendingHabits = habits.filter((h) => !h.isArchived).slice(0, 4);

  const completedTasksCount = tasks.filter((t) => t.status === 'DONE').length;
  const totalTasksCount = tasks.length || 1;
  const progressPercent = Math.round((completedTasksCount / totalTasksCount) * 100);

  const toggleTaskStatus = async (task: TaskDto) => {
    const nextStatus = task.status === 'DONE' ? 'TODO' : 'DONE';
    try {
      await apiClient.tasks.update(task.id, { status: nextStatus });
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
      );
    } catch {
      // Revert or show toast
    }
  };

  const handleQuickHabitCheckIn = async (habitId: string) => {
    try {
      await apiClient.habits.records.create({
        habitDefinitionId: habitId,
        recordType: 'REGULAR_COMPLETION',
      });
      loadData();
    } catch {
      // Handled
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.canvas }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { padding: spacing[4], paddingBottom: 90 }]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.action.primary}
          />
        }
      >
        {/* Header */}
        <View style={[styles.header, { marginBottom: spacing[4] }]}>
          <Text style={[styles.title, { color: colors.text.primary, textAlign }]}>
            {t('home.title')}
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: colors.text.secondary, textAlign, marginTop: spacing[1] },
            ]}
          >
            {t('home.subtitle')}
          </Text>
        </View>

        {/* Daily Progress Snapshot (FR-HOME-005) */}
        <Card style={styles.snapshotCard}>
          <View style={[styles.snapshotRow, { flexDirection: rowDirection }]}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.cardTitle,
                  { color: colors.text.primary, textAlign, marginBottom: spacing[1] },
                ]}
              >
                {t('home.dailyProgress')}
              </Text>
              <Text style={[{ color: colors.text.secondary, textAlign }]}>
                {completedTasksCount} / {tasks.length} {t('home.tasksCompleted')}
              </Text>
            </View>
            <Text style={[styles.percentText, { color: colors.action.primary }]}>
              {progressPercent}%
            </Text>
          </View>
          <ProgressBar progress={progressPercent} style={{ marginTop: spacing[3] }} />
        </Card>

        {/* Overdue Alert Banner (FR-HOME-003) */}
        {overdueTasks.length > 0 ? (
          <Card
            style={[
              styles.alertCard,
              {
                backgroundColor: isDark
                  ? 'rgba(239, 68, 68, 0.15)'
                  : 'rgba(239, 68, 68, 0.1)',
                borderColor: colors.feedback.error,
              },
            ]}
          >
            <View style={[styles.alertHeader, { flexDirection: rowDirection }]}>
              <Icon name="alertTriangle" size={18} color={colors.feedback.error} />
              <Text
                style={[
                  styles.alertTitle,
                  { color: colors.feedback.error, textAlign, flex: 1, marginStart: spacing[2] },
                ]}
              >
                {overdueTasks.length} {t('home.overdueAlert')}
              </Text>
            </View>
            {overdueTasks.slice(0, 3).map((item) => (
              <View
                key={item.id}
                style={[
                  styles.overdueItem,
                  {
                    flexDirection: rowDirection,
                    borderTopColor: 'rgba(239, 68, 68, 0.2)',
                    paddingTop: spacing[2],
                    marginTop: spacing[2],
                  },
                ]}
              >
                <Text
                  style={[
                    styles.itemTitle,
                    { color: colors.text.primary, textAlign, flex: 1 },
                  ]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
                <Badge label={t('common.overdue')} variant="error" />
              </View>
            ))}
          </Card>
        ) : null}

        {/* Today's Priorities (FR-HOME-001) */}
        <View style={[styles.sectionHeader, { flexDirection: rowDirection, marginTop: spacing[3] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, flex: 1 }]}>
            {t('home.priorities')}
          </Text>
          <Button variant="ghost" size="sm" onPress={() => router.push('/(tabs)/tasks')}>
            {t('common.all')}
          </Button>
        </View>

        {todayPriorities.length === 0 ? (
          tasks.length === 0 ? (
            <EmptyState
              iconName="tasks"
              title={t('tasks.emptyTitle')}
              description={t('tasks.emptyDescription')}
              actionLabel={t('home.quickTask')}
              onAction={() => setQuickCaptureVisible(true)}
            />
          ) : (
            <EmptyState
              iconName="check"
              title={t('home.noPriorities')}
              description={t('home.noPrioritiesDesc')}
              actionLabel={t('home.quickTask')}
              onAction={() => setQuickCaptureVisible(true)}
            />
          )
        ) : (
          todayPriorities.map((task) => {
            const isDone = task.status === 'DONE';
            return (
              <Card key={task.id} onPress={() => toggleTaskStatus(task)}>
                <View style={[styles.taskRow, { flexDirection: rowDirection }]}>
                  <Pressable
                    onPress={() => toggleTaskStatus(task)}
                    style={[
                      styles.checkbox,
                      {
                        borderColor: isDone ? colors.action.primary : colors.border.default,
                        backgroundColor: isDone ? colors.action.primary : 'transparent',
                        borderRadius: radii.sm,
                        marginEnd: spacing[3],
                      },
                    ]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isDone }}
                    accessibilityLabel={task.title}
                  >
                    {isDone ? <Icon name="check" size={14} color="#FFFFFF" strokeWidth={2.5} /> : null}
                  </Pressable>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.taskTitle,
                        {
                          color: isDone ? colors.text.tertiary : colors.text.primary,
                          textDecorationLine: isDone ? 'line-through' : 'none',
                          textAlign,
                        },
                      ]}
                      numberOfLines={2}
                    >
                      {task.title}
                    </Text>
                    {task.recurrenceRule ? (
                      <View style={{ flexDirection: rowDirection, alignItems: 'center', marginTop: 2 }}>
                        <Icon name="habits" size={12} color={colors.text.tertiary} />
                        <Text
                          style={[
                            styles.recurrenceText,
                            { color: colors.text.tertiary, marginStart: 4 },
                          ]}
                        >
                          {task.recurrenceRule.frequency}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Badge
                    label={task.priority.replace('_', ' ')}
                    variant={
                      task.priority === 'P1_URGENT'
                        ? 'urgent'
                        : task.priority === 'P2_HIGH'
                        ? 'warning'
                        : 'default'
                    }
                  />
                </View>
              </Card>
            );
          })
        )}

        {/* Pending Habit Check-Ins (FR-HOME-004) */}
        <View style={[styles.sectionHeader, { flexDirection: rowDirection, marginTop: spacing[4] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, flex: 1 }]}>
            {t('home.pendingHabits')}
          </Text>
          <Button variant="ghost" size="sm" onPress={() => router.push('/(tabs)/habits')}>
            {t('common.all')}
          </Button>
        </View>

        {pendingHabits.length === 0 ? (
          habits.length === 0 ? (
            <EmptyState
              iconName="habits"
              title={t('habits.emptyTitle')}
              description={t('habits.emptyDescription')}
              actionLabel={t('habits.newHabit')}
              onAction={() => router.push('/(tabs)/habits')}
            />
          ) : (
            <EmptyState
              iconName="check"
              title={t('home.allHabitsDone')}
              actionLabel={t('habits.newHabit')}
              onAction={() => router.push('/(tabs)/habits')}
            />
          )
        ) : (
          pendingHabits.map((habit) => (
            <Card key={habit.id}>
              <View style={[styles.habitRow, { flexDirection: rowDirection }]}>
                <View style={{ flex: 1, marginEnd: spacing[2] }}>
                  <Text
                    style={[
                      styles.itemTitle,
                      { color: colors.text.primary, textAlign, fontWeight: '600' },
                    ]}
                  >
                    {habit.title}
                  </Text>
                  <Text
                    style={[
                      styles.habitSubtitle,
                      { color: colors.text.secondary, textAlign, marginTop: 2 },
                    ]}
                  >
                    {habit.type === 'POSITIVE'
                      ? t('habits.positive')
                      : t('habits.unwanted')}
                  </Text>
                </View>
                <Button
                  variant="primary"
                  size="sm"
                  onPress={() => handleQuickHabitCheckIn(habit.id)}
                  accessibilityLabel={`${t('habits.checkIn')} ${habit.title}`}
                >
                  <Icon name="check" size={14} color="#FFFFFF" strokeWidth={2.5} />
                  <Text style={{ color: '#FFFFFF', fontWeight: '600', marginStart: 6, fontSize: 13 }}>
                    {t('habits.checkIn')}
                  </Text>
                </Button>
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      {/* Floating Action Button (FAB) (FR-HOME-006) */}
      <Pressable
        onPress={() => setQuickCaptureVisible(true)}
        style={[
          styles.fab,
          {
            backgroundColor: colors.action.primary,
            borderRadius: radii.full,
            [isRTL ? 'left' : 'right']: spacing[5],
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={t('home.quickAction')}
      >
        <Icon name="plus" size={24} color="#FFFFFF" strokeWidth={2.5} />
      </Pressable>

      {/* Quick Capture Modal (FR-HOME-006) */}
      <Modal
        visible={quickCaptureVisible}
        onClose={() => setQuickCaptureVisible(false)}
        title={t('home.quickAction')}
      >
        <View style={styles.quickModalContent}>
          <Button
            variant="secondary"
            size="lg"
            onPress={() => {
              setQuickCaptureVisible(false);
              router.push('/(tabs)/tasks');
            }}
            style={{ marginBottom: spacing[3] }}
          >
            <Icon name="tasks" size={18} color={colors.text.primary} />
            <Text style={{ marginStart: 10, color: colors.text.primary, fontWeight: '600' }}>
              {t('home.quickTask')}
            </Text>
          </Button>

          <Button
            variant="secondary"
            size="lg"
            onPress={() => {
              setQuickCaptureVisible(false);
              router.push('/projects');
            }}
            style={{ marginBottom: spacing[3] }}
          >
            <Icon name="projects" size={18} color={colors.text.primary} />
            <Text style={{ marginStart: 10, color: colors.text.primary, fontWeight: '600' }}>
              {t('projects.newProject')}
            </Text>
          </Button>

          <Button
            variant="secondary"
            size="lg"
            onPress={() => {
              setQuickCaptureVisible(false);
              router.push('/goals');
            }}
            style={{ marginBottom: spacing[3] }}
          >
            <Icon name="target" size={18} color={colors.text.primary} />
            <Text style={{ marginStart: 10, color: colors.text.primary, fontWeight: '600' }}>
              {t('goals.newGoal')}
            </Text>
          </Button>

          <Button
            variant="secondary"
            size="lg"
            onPress={() => {
              setQuickCaptureVisible(false);
              router.push('/(tabs)/finances');
            }}
            style={{ marginBottom: spacing[3] }}
          >
            <Icon name="dollar" size={18} color={colors.text.primary} />
            <Text style={{ marginStart: 10, color: colors.text.primary, fontWeight: '600' }}>
              {t('home.quickExpense')}
            </Text>
          </Button>

          <Button
            variant="secondary"
            size="lg"
            onPress={() => {
              setQuickCaptureVisible(false);
              router.push('/(tabs)/habits');
            }}
            style={{ marginBottom: spacing[3] }}
          >
            <Icon name="habits" size={18} color={colors.text.primary} />
            <Text style={{ marginStart: 10, color: colors.text.primary, fontWeight: '600' }}>
              {t('home.quickHabit')}
            </Text>
          </Button>

          <Button
            variant="secondary"
            size="lg"
            onPress={() => {
              setQuickCaptureVisible(false);
              router.push('/(tabs)/notes');
            }}
          >
            <Icon name="notes" size={18} color={colors.text.primary} />
            <Text style={{ marginStart: 10, color: colors.text.primary, fontWeight: '600' }}>
              {t('home.quickNote')}
            </Text>
          </Button>
        </View>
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
    marginTop: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
  },
  snapshotCard: {
    marginBottom: 16,
  },
  snapshotRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  percentText: {
    fontSize: 28,
    fontWeight: '700',
  },
  alertCard: {
    borderWidth: 1,
    marginBottom: 16,
  },
  alertHeader: {
    alignItems: 'center',
  },
  alertTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  overdueItem: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  taskRow: {
    alignItems: 'center',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkIcon: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '500',
  },
  recurrenceText: {
    fontSize: 12,
  },
  itemTitle: {
    fontSize: 15,
  },
  habitRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  habitSubtitle: {
    fontSize: 13,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  fabIcon: {
    fontSize: 28,
    fontWeight: 'bold',
    lineHeight: 30,
  },
  quickModalContent: {
    paddingVertical: 8,
  },
});
