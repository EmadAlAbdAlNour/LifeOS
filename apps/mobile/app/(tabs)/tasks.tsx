// Life OS Mobile — Tasks Screen
// Standards: FR-TASK-001..008, NFR-A11Y-002, apple-design, animate-expo

import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { formatDate } from '../../src/lib/receipt-format';
import {
  Screen,
  PageHead,
  Card,
  CardHead,
  Row,
  Button,
  Pill,
  SearchField,
  Sheet,
  Field,
  TextField,
  EmptyState,
  Loading,
  FilterRow,
} from '../../src/components/design';
import { AlertCircle, CalendarDays, CalendarRange, CheckCircle2, Clock, Flag, ListChecks } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { enumLabel, RECURRENCE_KEYS, TASK_PRIORITY_KEYS } from '../../src/lib/enums';
import { checklistProgress, setChecklistItemCompletion } from '../../src/lib/checklist';
import { emptyLink, taskDraftFrom, taskUpdateFrom, type LinkDraft, type TaskDraft } from '../../src/lib/edit-forms';
import { connectedOf, contextMeta } from '../../src/lib/connected';
import { EntityPicker } from '../../src/components/connected/EntityPicker';
import { AreaFilter, ToggleRow, matchesArea, useAreas, type AreaFilterValue } from '../../src/components/connected/bits';
import { useCacheStamp } from '../../src/lib/use-cache-stamp';
import { FailedWrites } from '../../src/components/ui/FailedWrites';
import { CachedAt } from '../../src/components/ui/CachedAt';


/** A row that exists only in the write queue, not on the server yet. */
const isPendingRow = (row: unknown): boolean =>
  (row as { __pending?: boolean } | null)?.__pending === true;

export default function TasksScreen() {
  const router = useRouter();
  const { quickAdd } = useLocalSearchParams<{ quickAdd?: string }>();
  const quickAddHandled = useRef(false);
  const { home } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, locale, textAlign, rowDirection } = useTranslation();
  const [search, setSearch] = useState('');
  const { areas } = useAreas();
  const [areaFilter, setAreaFilter] = useState<AreaFilterValue>(null);

  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const cachedAt = useCacheStamp('tasks.list', tasks);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'TODO' | 'IN_PROGRESS' | 'DONE'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'P1' | 'P2' | 'P3' | 'P4'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // A load that failed is not a list with nothing in it.
  const [loadFailed, setLoadFailed] = useState(false);
  const [createModalVisible, setCreateModalVisible] = useState(false);

  // Edit and delete sit behind the row's own menu: the web can put them beside
  // every row because a pointer is precise, a thumb is not.
  const [editingTask, setEditingTask] = useState<TaskDto | null>(null);
  const [editDraft, setEditDraft] = useState<TaskDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // The weekly review links to the task it means, so this screen opens that
  // task's own sheet instead of dropping the reader on a list to search. A
  // link to a recurring series names no row, and then the list is the answer.
  // The token changes on every push, so asking for the same task twice opens
  // it twice; the id alone would leave the second tap doing nothing.
  const { focus, open: openToken } = useLocalSearchParams<{ focus?: string; open?: string }>();
  const focusOpened = useRef<string | null>(null);
  useEffect(() => {
    if (!focus || !openToken || focusOpened.current === openToken) return;
    const target = tasks.find((task) => task.id === focus);
    if (!target) return;
    focusOpened.current = openToken;
    setEditingTask(target);
    setEditDraft(taskDraftFrom(target));
    setEditError('');
  }, [focus, openToken, tasks]);

  // New task form state
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('P2_HIGH');
  const [newRecurrence, setNewRecurrence] = useState<RecurrenceFrequency | ''>('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newProject, setNewProject] = useState<LinkDraft>(emptyLink);
  const [newGoal, setNewGoal] = useState<LinkDraft>(emptyLink);
  const [newArea, setNewArea] = useState<LinkDraft>(emptyLink);
  const [newInInbox, setNewInInbox] = useState(false);
  const [formError, setFormError] = useState('');

  const loadTasks = useCallback(async () => {
    try {
      // One page holds the whole list, the way the web asks for it: the default
      // page is twenty rows, and it is the newest twenty, so open work hid
      // behind a screenful of finished tasks.
      const res = await apiClient.tasks.list({ limit: 100 });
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

  useEffect(() => {
    if (quickAdd !== 'task') {
      quickAddHandled.current = false;
      return;
    }
    if (quickAddHandled.current) return;
    quickAddHandled.current = true;
    setCreateModalVisible(true);
    router.setParams({ quickAdd: undefined });
  }, [quickAdd, router]);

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
        projectId: newProject.id,
        goalId: newGoal.id,
        areaId: newArea.id,
        inInbox: newInInbox,
      } as never);
      setNewTitle('');
      setNewDescription('');
      setNewDueDate('');
      setNewRecurrence('');
      setNewProject(emptyLink);
      setNewGoal(emptyLink);
      setNewArea(emptyLink);
      setNewInInbox(false);
      setCreateModalVisible(false);
      loadTasks();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Error creating task');
    }
  };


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

  const searchTerm = search.trim().toLowerCase();
  const filteredTasks = tasks.filter((task) => {
    if (!matchesArea(task, areaFilter)) return false;
    if (searchTerm && !task.title.toLowerCase().includes(searchTerm)) return false;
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
  const visibleTasks = filteredTasks;
  const focusTask = filteredTasks.filter(isOpen).slice().sort((a, b) => urgency(a) - urgency(b))[0] ?? null;
  const focusMeta = focusTask
    ? [
        focusTask.dueDate ? formatDate(focusTask.dueDate, locale) : null,
        enumLabel(t, focusTask.priority, TASK_PRIORITY_KEYS),
      ]
        .filter(Boolean)
        .join(' · ')
    : null;

  // A filter pill carries the word alone: the Latin code beside an Arabic word
  // reorders itself under bidi and the same row ends up reading two ways.
  const priorityWord = (value: 'P1' | 'P2' | 'P3' | 'P4') => {
    const enumValue = value === 'P1' ? 'P1_URGENT' : value === 'P2' ? 'P2_HIGH' : value === 'P3' ? 'P3_MEDIUM' : 'P4_LOW';
    return enumLabel(t, enumValue, TASK_PRIORITY_KEYS).replace(/\bP\d\b/g, '').replace(/[·\s]+$/,'').trim();
  };

  const isLate = (task: TaskDto) =>
    !!task.dueDate && String(task.dueDate).slice(0, 10) < todayStr && isOpen(task);

  // The list is read by when the work falls due, the way the web reads it:
  // overdue, today, the rest of the week, later, and what is already done.
  const weekAheadStr = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  })();
  const taskGroups: { key: string; label: string; tone: 'danger' | 'accent' | 'purple' | 'teal' | 'success'; icon: React.ReactNode; items: TaskDto[] }[] = [
    { key: 'overdue', label: t('homeDash.overdue'), tone: 'danger', icon: <AlertCircle size={17} />, items: [] },
    { key: 'today', label: t('tasks.groupToday'), tone: 'accent', icon: <CalendarDays size={17} />, items: [] },
    { key: 'week', label: t('homeDash.thisWeek'), tone: 'purple', icon: <CalendarRange size={17} />, items: [] },
    { key: 'later', label: t('tasks.groupLater'), tone: 'teal', icon: <Clock size={17} />, items: [] },
    { key: 'done', label: t('homeDash.completed'), tone: 'success', icon: <CheckCircle2 size={17} />, items: [] },
  ];
  // The focus card carries the next thing; the list carries what is left.
  // Printing the same task twice makes the list look like it is double-counting.
  for (const task of visibleTasks.filter((task) => task.id !== focusTask?.id)) {
    const due = task.dueDate ? String(task.dueDate).slice(0, 10) : null;
    const finished = task.status === 'DONE' || task.status === 'CANCELLED';
    const bucket = finished
      ? 'done'
      : !due
        ? 'later'
        : due < todayStr
          ? 'overdue'
          : due === todayStr
            ? 'today'
            : due <= weekAheadStr
              ? 'week'
              : 'later';
    taskGroups.find((group) => group.key === bucket)!.items.push(task);
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />}
      >
        <PageHead
          title={t('tasks.title')}
          icon={<ListChecks size={20} />}
          tone="accent"
          action={
            <Button label={t('tasks.create')} onPress={() => setCreateModalVisible(true)} />
          }
        />
        <CachedAt cachedAt={cachedAt} style={{ color: home.textMuted, textAlign }} />
        <FailedWrites namespace="tasks" />

        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t('tasks.searchPlaceholder')}
        />

        <FilterRow>
          {(['ALL', 'TODO', 'IN_PROGRESS', 'DONE'] as const).map((value) => (
            <Pill
              key={value}
              label={
                value === 'ALL'
                  ? t('tasks.allStatuses')
                  : value === 'TODO'
                    ? t('tasks.open')
                    : value === 'IN_PROGRESS'
                      ? t('tasks.inProgress')
                      : t('tasks.completed')
              }
              active={statusFilter === value}
              onPress={() => setStatusFilter(value)}
            />
          ))}
        </FilterRow>

        <FilterRow>
          {(['ALL', 'P1', 'P2', 'P3', 'P4'] as const).map((value) => (
            <Pill
              key={value}
              label={
                value === 'ALL'
                  ? t('tasks.allPriorities')
                  : priorityWord(value)
              }
              active={priorityFilter === value}
              onPress={() => setPriorityFilter(value)}
            />
          ))}
        </FilterRow>

        <AreaFilter value={areaFilter} onChange={setAreaFilter} areas={areas} />

        {isLoading ? (
          <Loading />
        ) : loadFailed ? (
          <Card>
            <EmptyState title={t('common.error')} description={t('common.tryAgain')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void loadTasks()} />
            </View>
          </Card>
        ) : (
          <>
            {focusTask ? (
              <Card label={t('home.nextUp')}>
                <CardHead
                  title={t('home.nextUp')}
                  icon={<Flag size={17} />}
                  tone="accent"
                />
                <Row
                  first
                  title={focusTask.title}
                  meta={focusMeta ?? undefined}
                  chip={
                    isPendingRow(focusTask) ? (
                      <Pill label={t('common.notSentYet')} />
                    ) : isLate(focusTask) ? (
                      <Pill label={t('home.chipLate')} />
                    ) : undefined
                  }
                  onOpen={() => router.push(`/task/${focusTask.id}` as never)}
                />
                <View style={{ flexDirection: rowDirection, gap: 8, marginTop: 10 }}>
                  <Button label={t('home.markDone')} onPress={() => void toggleTaskStatus(focusTask)} />
                </View>
              </Card>
            ) : null}

            {visibleTasks.length === 0 ? (
              <Card>
                <EmptyState title={t('tasks.emptyTitle')} description={t('tasks.emptyBody')} />
              </Card>
            ) : (
              taskGroups
                .filter((group) => group.items.length > 0)
                .map((group) => (
                  <Card key={group.key} label={group.label}>
                    <CardHead
                      title={`${group.label} · ${group.items.length}`}
                      icon={group.icon}
                      tone={group.tone}
                    />
                    {group.items.map((task, index) => (
                  <Row
                    key={task.id}
                    first={index === 0}
                    title={task.title}
                    meta={[task.dueDate ? formatDate(task.dueDate, locale) : null, enumLabel(t, task.priority, TASK_PRIORITY_KEYS), contextMeta(task), connectedOf(task).inboxAt ? t('connected.inbox.inInbox') : null]
                      .filter(Boolean)
                      .join(' · ')}
                    chip={
                      isPendingRow(task) ? (
                        <Pill label={t('common.notSentYet')} />
                      ) : isLate(task) ? (
                        <Pill label={t('home.chipLate')} />
                      ) : undefined
                    }
                    check={
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: task.status === 'DONE' }}
                        accessibilityLabel={task.title}
                        hitSlop={10}
                        onPress={() => void toggleTaskStatus(task)}
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 6,
                          borderWidth: 1.5,
                          borderColor: task.status === 'DONE' ? home.accent : home.textMuted,
                          backgroundColor: task.status === 'DONE' ? home.accent : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {task.status === 'DONE' ? <Text style={{ color: home.accentText, fontSize: 11 }}>✓</Text> : null}
                      </Pressable>
                    }
                        onOpen={() => router.push(`/task/${task.id}` as never)}
                      />
                    ))}
                  </Card>
                ))
            )}
          </>
        )}
      </ScrollView>

      {/* create */}
      <Sheet
        open={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        title={t('tasks.create')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button label={t('common.cancel')} variant="secondary" onPress={() => setCreateModalVisible(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={t('common.save')} onPress={() => void handleCreateTask()} />
            </View>
          </>
        }
      >
        <Field label={t('tasks.fieldTitle')}>
          <TextField value={newTitle} onChangeText={setNewTitle} placeholder={t('tasks.titlePlaceholder')} />
        </Field>
        <Field label={t('tasks.fieldDescription')}>
          <TextField
            value={newDescription}
            onChangeText={setNewDescription}
            placeholder={t('tasks.descriptionPlaceholder')}
            multiline
          />
        </Field>
        <Field label={t('tasks.fieldDueDate')}>
          <TextField value={newDueDate} onChangeText={setNewDueDate} placeholder="YYYY-MM-DD" />
        </Field>
        <EntityPicker label={t('connected.link.project')} type="project" value={newProject} onChange={setNewProject} />
        <EntityPicker label={t('connected.link.goal')} type="goal" value={newGoal} onChange={setNewGoal} />
        <EntityPicker label={t('connected.link.area')} type="area" value={newArea} onChange={setNewArea} />
        <ToggleRow label={t('connected.inbox.saveToInbox')} value={newInInbox} onChange={setNewInInbox} />
        {formError ? <Text style={{ color: home.danger, fontSize: 12 }}>{formError}</Text> : null}
      </Sheet>

      {/* the editor: one sheet per record, and the only place a record is deleted */}
      <Sheet
        open={!!editingTask}
        onClose={closeTaskEdit}
        title={t('tasks.editTask')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button
                label={t('tasks.deleteTask')}
                variant="danger"
                onPress={() => editingTask && confirmDeleteTask(editingTask)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={t('common.save')}
                disabled={isSavingEdit}
                onPress={() => void handleSaveTaskEdit()}
              />
            </View>
          </>
        }
      >
        {editDraft ? (
          <>
            <Field label={t('tasks.fieldTitle')}>
              <TextField
                value={editDraft.title}
                onChangeText={(next) => setEditDraft({ ...editDraft, title: next })}
              />
            </Field>
            <Field label={t('tasks.fieldDescription')}>
              <TextField
                value={editDraft.description}
                onChangeText={(next) => setEditDraft({ ...editDraft, description: next })}
                multiline
              />
            </Field>
            <Field label={t('tasks.fieldDueDate')}>
              <TextField
                value={editDraft.dueDate}
                onChangeText={(next) => setEditDraft({ ...editDraft, dueDate: next })}
                placeholder="YYYY-MM-DD"
              />
            </Field>
            <EntityPicker label={t('connected.link.project')} type="project" value={editDraft.project} onChange={(project) => setEditDraft({ ...editDraft, project })} />
            <EntityPicker label={t('connected.link.goal')} type="goal" value={editDraft.goal} onChange={(goal) => setEditDraft({ ...editDraft, goal })} />
            <EntityPicker label={t('connected.link.area')} type="area" value={editDraft.area} onChange={(area) => setEditDraft({ ...editDraft, area })} />
            <ToggleRow label={t('connected.inbox.saveToInbox')} value={editDraft.inInbox} onChange={(inInbox) => setEditDraft({ ...editDraft, inInbox })} />
            {editError ? <Text style={{ color: home.danger, fontSize: 12 }}>{editError}</Text> : null}
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
