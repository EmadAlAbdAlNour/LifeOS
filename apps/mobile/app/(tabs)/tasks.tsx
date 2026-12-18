// Life OS Mobile — Tasks Screen
// Standards: FR-TASK-001..008, NFR-A11Y-002, apple-design, animate-expo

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
  ChecklistItem,
  TaskDto,
  TaskPriority,
  TaskStatus,
  RecurrenceFrequency,
} from '@lifeos/contracts';
import { useRouter } from 'expo-router';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { Card } from '../../src/components/ui/Card';
import { FocusCard } from '../../src/components/ui/FocusCard';
import { formatDate } from '../../src/lib/receipt-format';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { SegmentedControl } from '../../src/components/ui/SegmentedControl';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { LoadError } from '../../src/components/ui/LoadError';
import { Modal } from '../../src/components/ui/Modal';
import { ActionSheet, RowMenuButton, type SheetAction } from '../../src/components/ui/ActionSheet';
import { Icon } from '../../src/components/ui/Icon';
import { enumLabel, RECURRENCE_KEYS, TASK_PRIORITY_KEYS } from '../../src/lib/enums';
import { checklistProgress, setChecklistItemCompletion } from '../../src/lib/checklist';
import { taskDraftFrom, taskUpdateFrom, type TaskDraft } from '../../src/lib/edit-forms';

export default function TasksScreen() {
  const router = useRouter();
  const { colors, spacing, radii } = useTheme();
  const { t, locale, textAlign, rowDirection } = useTranslation();

  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'TODO' | 'IN_PROGRESS' | 'DONE'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'P1' | 'P2' | 'P3' | 'P4'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // A load that failed is not a list with nothing in it.
  const [loadFailed, setLoadFailed] = useState(false);
  const [createModalVisible, setCreateModalVisible] = useState(false);

  // Edit and delete sit behind the row's own menu: the web can put them beside
  // every row because a pointer is precise, a thumb is not.
  const [sheetTask, setSheetTask] = useState<TaskDto | null>(null);
  const [editingTask, setEditingTask] = useState<TaskDto | null>(null);
  const [editDraft, setEditDraft] = useState<TaskDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // New task form state
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('P2_HIGH');
  const [newRecurrence, setNewRecurrence] = useState<RecurrenceFrequency | ''>('');
  const [newDueDate, setNewDueDate] = useState('');
  const [formError, setFormError] = useState('');

  const loadTasks = useCallback(async () => {
    try {
      const res = await apiClient.tasks.list();
      setTasks(res);
      setLoadFailed(false);
    } catch {
      // Nothing cached to fall back on: the list on screen is unknown, not empty.
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadTasks();
  };

  const toggleTaskStatus = async (task: TaskDto) => {
    const nextStatus = task.status === 'DONE' ? 'TODO' : 'DONE';
    try {
      await apiClient.tasks.update(task.id, { status: nextStatus });
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
      );
    } catch {
      // Ignored
    }
  };

  const toggleChecklistItem = async (task: TaskDto, item: ChecklistItem) => {
    const nextCompleted = !item.isCompleted;
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? setChecklistItemCompletion(t, item.id, nextCompleted) : t))
    );

    try {
      const updated = await apiClient.tasks.updateChecklistItem(task.id, item.id, {
        isCompleted: nextCompleted,
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    } catch {
      // Revert to the state the server still has.
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    }
  };

  const handleCreateTask = async () => {
    if (!newTitle.trim()) {
      setFormError(t('common.required'));
      return;
    }
    setFormError('');

    try {
      await apiClient.tasks.create({
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
        priority: newPriority,
        recurrenceRule: newRecurrence ? { frequency: newRecurrence, interval: 1 } : undefined,
        dueDate: newDueDate || undefined,
      });
      setNewTitle('');
      setNewDescription('');
      setNewDueDate('');
      setNewRecurrence('');
      setCreateModalVisible(false);
      loadTasks();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Error creating task');
    }
  };

  const openTaskMenu = (task: TaskDto) => setSheetTask(task);

  const openTaskEdit = (task: TaskDto) => {
    setEditingTask(task);
    setEditDraft(taskDraftFrom(task));
    setEditError('');
  };

  const closeTaskEdit = () => {
    setEditingTask(null);
    setEditDraft(null);
    setEditError('');
  };

  const handleSaveTaskEdit = async () => {
    if (!editingTask || !editDraft) return;
    if (!editDraft.title.trim()) {
      setEditError(t('common.required'));
      return;
    }
    setEditError('');
    setIsSavingEdit(true);
    try {
      const updated = await apiClient.tasks.update(editingTask.id, taskUpdateFrom(editDraft));
      setTasks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      closeTaskEdit();
      loadTasks();
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const deleteTask = async (task: TaskDto) => {
    try {
      await apiClient.tasks.delete(task.id);
      setTasks((prev) => prev.filter((item) => item.id !== task.id));
      loadTasks();
    } catch {
      Alert.alert(t('common.error'), t('common.retry'));
    }
  };

  const confirmDeleteTask = (task: TaskDto) => {
    Alert.alert(t('tasks.deleteTask'), t('common.deleteWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void deleteTask(task) },
    ]);
  };

  const handleSheetAction = (key: string) => {
    const task = sheetTask;
    setSheetTask(null);
    if (!task) return;
    if (key === 'edit') openTaskEdit(task);
    if (key === 'delete') confirmDeleteTask(task);
  };

  const taskActions: SheetAction[] = [
    { key: 'edit', label: t('tasks.editTask'), icon: 'edit' },
    { key: 'delete', label: t('tasks.deleteTask'), icon: 'trash', destructive: true },
  ];

  const filteredTasks = tasks.filter((task) => {
    if (statusFilter !== 'ALL' && task.status !== statusFilter) return false;
    if (priorityFilter !== 'ALL' && !task.priority.startsWith(priorityFilter)) return false;
    return true;
  });

  // One focus per screen: the task that most needs doing now. Overdue first,
  // then due today, then priority. The rows below carry the rest.
  const todayStr = new Date().toISOString().slice(0, 10);
  const isOpen = (task: TaskDto) => task.status !== 'DONE' && task.status !== 'CANCELLED';
  const priorityRank: Record<string, number> = { P1_URGENT: 0, P2_HIGH: 1, P3_MEDIUM: 2, P4_LOW: 3 };
  const urgency = (task: TaskDto): number => {
    const due = task.dueDate ? String(task.dueDate).slice(0, 10) : null;
    const bucket = due && due < todayStr ? 0 : due === todayStr ? 1 : 2;
    return bucket * 10 + (priorityRank[task.priority] ?? 3);
  };
  const focusTask = filteredTasks.filter(isOpen).slice().sort((a, b) => urgency(a) - urgency(b))[0] ?? null;
  const focusMeta = focusTask
    ? [
        focusTask.dueDate ? formatDate(focusTask.dueDate, locale) : null,
        enumLabel(t, focusTask.priority, TASK_PRIORITY_KEYS),
        focusTask.dueDate && String(focusTask.dueDate).slice(0, 10) < todayStr ? t('home.chipLate') : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : null;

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
              {t('tasks.title')}
            </Text>
          </View>
          <Button
            variant="secondary"
            size="sm"
            onPress={() => setCreateModalVisible(true)}
            accessibilityLabel={t('tasks.newTask')}
          >
            {t('tasks.newTask')}
          </Button>
        </View>

        {/* Work Hub Switcher (Tasks, Projects, Goals) */}
        <View style={[{ flexDirection: rowDirection, gap: 8, marginBottom: spacing[3] }]}>
          <Button
            variant="secondary"
            size="sm"
            onPress={() => router.push('/projects')}
            style={{ flex: 1 }}
          >
            {t('projects.title')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onPress={() => router.push('/goals')}
            style={{ flex: 1 }}
          >
            {t('goals.title')}
          </Button>
        </View>

        {/* Status Filter */}
        <SegmentedControl
          options={[
            { value: 'ALL', label: t('common.all') },
            { value: 'TODO', label: t('tasks.statusTodo') },
            { value: 'IN_PROGRESS', label: t('tasks.statusInProgress') },
            { value: 'DONE', label: t('tasks.statusDone') },
          ]}
          value={statusFilter}
          onChange={setStatusFilter}
          style={{ marginBottom: spacing[3] }}
        />

        {focusTask ? (
          <FocusCard
            label={t('home.nextUp')}
            title={focusTask.title}
            meta={focusMeta}
            actionLabel={t('home.markDone')}
            onAction={() => toggleTaskStatus(focusTask)}
            onMenu={() => openTaskMenu(focusTask)}
          />
        ) : null}

        {/* Task List */}
        {loadFailed && tasks.length === 0 ? (
          <LoadError
            onRetry={() => {
              setIsLoading(true);
              void loadTasks();
            }}
          />
        ) : tasks.length === 0 ? (
          <EmptyState
            iconName="tasks"
            title={t('tasks.noTasks')}
            description={t('tasks.emptyDescription')}
            actionLabel={t('tasks.newTask')}
            onAction={() => setCreateModalVisible(true)}
          />
        ) : filteredTasks.length === 0 ? (
          <EmptyState
            iconName="filter"
            title={t('tasks.emptyTitle')}
            description={t('tasks.filterByStatus')}
            actionLabel={t('common.all')}
            onAction={() => {
              setStatusFilter('ALL');
              setPriorityFilter('ALL');
            }}
          />
        ) : (
          filteredTasks
            // The focused task already sits in the card above; repeating it in
            // the list below read as a duplicate entry.
            .filter((task) => task.id !== focusTask?.id)
            .map((task) => {
            const isDone = task.status === 'DONE';
            return (
              <View
                key={task.id}
                style={{
                  backgroundColor: 'transparent',
                  borderWidth: 0,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border.subtle,
                  borderRadius: 0,
                  paddingHorizontal: 0,
                  paddingVertical: spacing[3],
                  marginBottom: 0,
                }}
              >
                <View style={[styles.taskRow, { flexDirection: rowDirection }]}>
                  <Pressable
                    onPress={() => toggleTaskStatus(task)}
                    /* The box is 24px; the target around it is not. */
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={[
                      styles.checkbox,
                      {
                        borderColor: isDone ? colors.action.primary : colors.border.default,
                        backgroundColor: isDone ? colors.action.primary : 'transparent',
                        borderRadius: radii.sm,
                        marginEnd: spacing[3],
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                    ]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isDone }}
                    accessibilityLabel={task.title}
                  >
                    {isDone ? <Icon name="check" size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                  </Pressable>

                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.taskTitle,
                        {
                          color: isDone ? colors.text.tertiary : colors.text.primary,
                          textAlign,
                        },
                      ]}
                      numberOfLines={2}
                    >
                      {task.title}
                    </Text>
                    {task.description ? (
                      <Text
                        style={[
                          styles.taskDescription,
                          { color: colors.text.secondary, textAlign, marginTop: 2 },
                        ]}
                        numberOfLines={1}
                      >
                        {task.description}
                      </Text>
                    ) : null}
                    <View
                      style={[
                        styles.metaRow,
                        { flexDirection: rowDirection, marginTop: spacing[2], alignItems: 'center' },
                      ]}
                    >
                      {task.dueDate ? (
                        <View style={[{ flexDirection: rowDirection, alignItems: 'center', marginEnd: spacing[3] }]}>
                          <Icon name="calendar" size={12} color={colors.text.tertiary} />
                          <Text
                            style={[
                              styles.metaText,
                              { color: colors.text.tertiary, marginStart: 4 },
                            ]}
                          >
                            {formatDate(task.dueDate, locale)}
                          </Text>
                        </View>
                      ) : null}
                      {task.recurrenceRule ? (
                        <View style={[{ flexDirection: rowDirection, alignItems: 'center' }]}>
                          <Icon name="habits" size={12} color={colors.action.primary} />
                          <Text style={[styles.metaText, { color: colors.action.primary, marginStart: 4 }]}>
                            {enumLabel(t, task.recurrenceRule.frequency, RECURRENCE_KEYS)}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Subtasks (FR-TASK-004), tickable straight from the card */}
                    {task.checklist.length > 0 ? (
                      <View style={[styles.checklistSection, { marginTop: spacing[2] }]}>
                        <View style={[{ flexDirection: rowDirection, alignItems: 'center' }]}>
                          <Icon name="tasks" size={11} color={colors.text.tertiary} />
                          <Text style={[styles.metaText, { color: colors.text.tertiary, marginStart: 4 }]}>
                            {checklistProgress(task).completed}/{checklistProgress(task).total}
                          </Text>
                        </View>
                        {task.checklist.map((item) => (
                          <Pressable
                            key={item.id}
                            onPress={() => toggleChecklistItem(task, item)}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: item.isCompleted }}
                            accessibilityLabel={item.title}
                            style={({ pressed }) => [
                              styles.checklistItem,
                              {
                                flexDirection: rowDirection,
                                alignItems: 'center',
                                opacity: pressed ? 0.6 : 1,
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.checklistBox,
                                {
                                  borderColor: item.isCompleted
                                    ? colors.action.primary
                                    : colors.border.default,
                                  backgroundColor: item.isCompleted
                                    ? colors.action.primary
                                    : 'transparent',
                                  borderRadius: radii.sm,
                                  marginEnd: spacing[2],
                                },
                              ]}
                            >
                              {item.isCompleted ? (
                                <Icon name="check" size={9} color="#FFFFFF" strokeWidth={3} />
                              ) : null}
                            </View>
                            <Text
                              style={[
                                styles.checklistText,
                                {
                                  color: item.isCompleted
                                    ? colors.text.tertiary
                                    : colors.text.secondary,
                                  textDecorationLine: item.isCompleted ? 'line-through' : 'none',
                                  textAlign,
                                  flex: 1,
                                },
                              ]}
                              numberOfLines={1}
                            >
                              {item.title}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>

                  <Badge
                    label={enumLabel(t, task.priority, TASK_PRIORITY_KEYS)}
                    variant={
                      task.priority === 'P1_URGENT'
                        ? 'urgent'
                        : task.priority === 'P2_HIGH'
                        ? 'warning'
                        : 'default'
                    }
                  />
                  <RowMenuButton
                    label={t('common.actions')}
                    onPress={() => openTaskMenu(task)}
                  />
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Create Task Modal */}
      <Modal
        visible={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        title={t('tasks.newTask')}
      >
        <Input
          label={t('tasks.taskTitle')}
          value={newTitle}
          onChangeText={setNewTitle}
          error={formError}
          autoFocus
        />

        <Input
          label={t('tasks.description')}
          value={newDescription}
          onChangeText={setNewDescription}
          multiline
        />

        <Text
          style={[
            styles.label,
            { color: colors.text.secondary, textAlign, marginBottom: spacing[1] },
          ]}
        >
          {t('tasks.priorityLabel')}
        </Text>
        <SegmentedControl
          options={[
            { value: 'P1_URGENT', label: 'P1' },
            { value: 'P2_HIGH', label: 'P2' },
            { value: 'P3_MEDIUM', label: 'P3' },
            { value: 'P4_LOW', label: 'P4' },
          ]}
          value={newPriority}
          onChange={(val) => setNewPriority(val as TaskPriority)}
          style={{ marginBottom: spacing[3] }}
        />

        <Text
          style={[
            styles.label,
            { color: colors.text.secondary, textAlign, marginBottom: spacing[1] },
          ]}
        >
          {t('tasks.recurrence')}
        </Text>
        <SegmentedControl
          options={[
            { value: '', label: t('tasks.recurrenceNone') },
            { value: 'DAILY', label: t('tasks.recurrenceDaily') },
            { value: 'WEEKLY', label: t('tasks.recurrenceWeekly') },
            { value: 'MONTHLY', label: t('tasks.recurrenceMonthly') },
          ]}
          value={newRecurrence}
          onChange={(val) => setNewRecurrence(val as RecurrenceFrequency | '')}
          style={{ marginBottom: spacing[3] }}
        />

        <Input
          label={t('tasks.dueDateLabel')}
          placeholder={t('common.datePlaceholder')}
          value={newDueDate}
          onChangeText={setNewDueDate}
        />

        <Button
          variant="primary"
          size="lg"
          onPress={handleCreateTask}
          style={{ marginTop: spacing[3] }}
        >
          {t('common.create')}
        </Button>
      </Modal>

      <ActionSheet
        visible={sheetTask !== null}
        title={sheetTask?.title}
        actions={taskActions}
        onSelect={handleSheetAction}
        onClose={() => setSheetTask(null)}
      />

      {/* Edit Task Modal — the same fields the web editor has */}
      <Modal
        visible={editingTask !== null}
        onClose={closeTaskEdit}
        title={t('tasks.editTask')}
      >
        {editDraft ? (
          <>
            <Input
              label={t('tasks.taskTitle')}
              value={editDraft.title}
              onChangeText={(value) => setEditDraft({ ...editDraft, title: value })}
              error={editError}
            />

            <Input
              label={t('tasks.description')}
              value={editDraft.description}
              onChangeText={(value) => setEditDraft({ ...editDraft, description: value })}
              multiline
            />

            <Text
              style={[
                styles.label,
                { color: colors.text.secondary, textAlign, marginBottom: spacing[1] },
              ]}
            >
              {t('tasks.priorityLabel')}
            </Text>
            <SegmentedControl
              options={[
                { value: 'P1_URGENT', label: 'P1' },
                { value: 'P2_HIGH', label: 'P2' },
                { value: 'P3_MEDIUM', label: 'P3' },
                { value: 'P4_LOW', label: 'P4' },
              ]}
              value={editDraft.priority}
              onChange={(val) => setEditDraft({ ...editDraft, priority: val as TaskPriority })}
              style={{ marginBottom: spacing[3] }}
            />

            <Text
              style={[
                styles.label,
                { color: colors.text.secondary, textAlign, marginBottom: spacing[1] },
              ]}
            >
              {t('tasks.recurrence')}
            </Text>
            <SegmentedControl
              options={[
                { value: '', label: t('tasks.recurrenceNone') },
                { value: 'DAILY', label: t('tasks.recurrenceDaily') },
                { value: 'WEEKLY', label: t('tasks.recurrenceWeekly') },
                { value: 'MONTHLY', label: t('tasks.recurrenceMonthly') },
              ]}
              value={editDraft.recurrence}
              onChange={(val) =>
                setEditDraft({ ...editDraft, recurrence: val as RecurrenceFrequency | '' })
              }
              style={{ marginBottom: spacing[3] }}
            />

            <Input
              label={t('tasks.dueDateLabel')}
              placeholder={t('common.datePlaceholder')}
              value={editDraft.dueDate}
              onChangeText={(value) => setEditDraft({ ...editDraft, dueDate: value })}
            />

            <Button
              variant="primary"
              size="lg"
              onPress={handleSaveTaskEdit}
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
    fontWeight: '600',
  },
  taskDescription: {
    fontSize: 13,
  },
  metaRow: {
    alignItems: 'center',
  },
  metaText: {
    fontSize: 12,
  },
  checklistSection: {
    width: '100%',
  },
  checklistItem: {
    marginTop: 3,
  },
  checklistBox: {
    width: 14,
    height: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checklistText: {
    fontSize: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
  },
});
