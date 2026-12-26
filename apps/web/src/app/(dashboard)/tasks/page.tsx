'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { enumLabel, RECURRENCE_KEYS, TASK_PRIORITY_KEYS } from '@/lib/i18n/enums';
import { apiClient } from '@/lib/api';
import { getLocalDateString } from '@/lib/timezone';
import { browserTimeZone } from '@/lib/device-timezone';
import { useBrowserValue } from '@/lib/browser-store';
import type {
  TaskDto,
  TaskPriority,
  RecurrenceFrequency,
  ChecklistItemInput,
  TaskRecurrenceRuleInput,
  ProjectDto,
  GoalDto,
} from '@lifeos/contracts';
import { Button, Card, CardHead, CardTitle, Check, Chip, EmptyLine, FilterChip, EmptyState, Field, FocusCard, List, Page, PageHead, Row, RowAction, SearchField, SelectInput, Sheet, TextArea, TextInput, Tone } from '@/components/design';
import { AlertCircle, CalendarDays, CalendarRange, CheckCircle2, Clock, ListChecks } from 'lucide-react';
import { displayText } from '@/lib/text';
import { useToast } from '@/components/ui/toast';
import { useRouter } from 'next/navigation';
import { EntityPicker } from '@/components/connected/entity-picker';
import { AreaFilterChips, ContextMeta } from '@/components/connected/shared';
import type { TaskX } from '@/lib/connected';

export default function TasksPage() {
  const router = useRouter();
  const quickAddHandled = useRef(false);
  const editHandled = useRef(false);
  const { t, locale } = useTranslation();
  const { showToast } = useToast();
  // Due times are wall-clock in the device's own timezone, so the task carries
  // that zone alongside the time instead of dropping it. The browser is the only
  // place that knows it, so it is read through the browser store: the server
  // renders UTC, and the device's zone takes over after the first render.
  const readTimeZone = useCallback(() => browserTimeZone() ?? 'UTC', []);
  const userTimezone = useBrowserValue(readTimeZone, 'UTC');

  const [tasks, setTasks] = useState<TaskDto[]>([]);
  // A group opens at four rows and expands on request: a screen that printed
  // every task at once was a wall, and the four other screens stop at four.
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState('');

  // Dialog State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [activeTask, setActiveTask] = useState<TaskDto | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formPriority, setFormPriority] = useState<TaskPriority>('P3_MEDIUM');
  const [formDueDate, setFormDueDate] = useState('');
  const [formDueTime, setFormDueTime] = useState('');
  const [formProjectId, setFormProjectId] = useState<string>('');
  const [formGoalId, setFormGoalId] = useState<string>('');
  const [formAreaId, setFormAreaId] = useState<string>('');
  const [formInInbox, setFormInInbox] = useState(false);
  const [formChecklist, setFormChecklist] = useState<ChecklistItemInput[]>([]);
  const [newChecklistText, setNewChecklistText] = useState('');
  const [hasRecurrence, setHasRecurrence] = useState(false);
  const [recurrenceFrequency, setRecurrenceFrequency] = useState<RecurrenceFrequency>('WEEKLY');
  const [recurrenceInterval, setRecurrenceInterval] = useState('1');

  const fetchTasks = useCallback(async () => {
    try {
      // One page holds the whole list: the screen sorts and picks its focus
      // itself, so a server-side page boundary must not hide the open work
      // behind a screenful of finished tasks.
      const filter: Record<string, string | number | boolean | undefined> = { limit: 100 };
      if (statusFilter !== 'ALL') filter.status = statusFilter;
      if (priorityFilter !== 'ALL') filter.priority = priorityFilter;
    if (areaFilter) filter.areaId = areaFilter;
      if (areaFilter) filter.areaId = areaFilter;

      const [taskData, projectData, goalData] = await Promise.all([
        apiClient.tasks.list(filter),
        apiClient.projects.list().catch(() => []),
        apiClient.goals.list().catch(() => []),
      ]);

      setTasks(taskData);
      setProjects(projectData);
      setGoals(goalData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }, [statusFilter, priorityFilter, areaFilter, t]);

  useEffect(() => {
    let active = true;
    const filter: Record<string, string | number | boolean | undefined> = { limit: 100 };
    if (statusFilter !== 'ALL') filter.status = statusFilter;
    if (priorityFilter !== 'ALL') filter.priority = priorityFilter;
    if (areaFilter) filter.areaId = areaFilter;

    Promise.all([
      apiClient.tasks.list(filter),
      apiClient.projects.list().catch(() => []),
      apiClient.goals.list().catch(() => []),
    ])
      .then(([taskData, projectData, goalData]) => {
        if (active) {
          setTasks(taskData);
          setProjects(projectData);
          setGoals(goalData);
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : t('common.error'));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [statusFilter, priorityFilter, areaFilter, t]);

  const openCreateModal = useCallback(() => {
    setActiveTask(null);
    setFormTitle('');
    setFormDescription('');
    setFormPriority('P3_MEDIUM');
    setFormDueDate('');
    setFormDueTime('');
    setFormProjectId('');
    setFormGoalId('');
    setFormAreaId('');
    setFormInInbox(false);
    setFormChecklist([]);
    setNewChecklistText('');
    setHasRecurrence(false);
    setRecurrenceFrequency('WEEKLY');
    setRecurrenceInterval('1');
    setIsModalOpen(true);
  }, []);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('quickAdd') !== 'task') {
      quickAddHandled.current = false;
      return;
    }
    if (quickAddHandled.current) return;
    quickAddHandled.current = true;
    openCreateModal();
    url.searchParams.delete('quickAdd');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [openCreateModal]);

  const openEditModal = (task: TaskDto) => {
    setActiveTask(task);
    setFormTitle(task.title);
    setFormDescription(task.description || '');
    setFormPriority(task.priority);
    setFormDueDate(task.dueDate ? task.dueDate.split('T')[0] : '');
    setFormDueTime(task.dueTime ?? '');
    setFormProjectId(task.projectId || '');
    setFormGoalId(task.goalId || '');
    setFormAreaId((task as TaskX).areaId || '');
    setFormInInbox(Boolean((task as TaskX).inboxAt));
    setFormChecklist(
      task.checklist ? task.checklist.map((item) => ({ id: item.id, title: item.title, isCompleted: item.isCompleted })) : []
    );
    setNewChecklistText('');
    if (task.recurrenceRule) {
      setHasRecurrence(true);
      setRecurrenceFrequency(task.recurrenceRule.frequency);
      setRecurrenceInterval(String(task.recurrenceRule.interval || 1));
    } else {
      setHasRecurrence(false);
      setRecurrenceFrequency('WEEKLY');
      setRecurrenceInterval('1');
    }
    setIsModalOpen(true);
  };

  // Opening the sheet named by ?edit= is this effect's job: one open per
  // deep link, guarded by editHandled.
  useEffect(() => {
    if (typeof window === 'undefined' || isLoading || editHandled.current) return;
    const url = new URL(window.location.href);
    const editId = url.searchParams.get('edit');
    if (!editId) return;
    const found = tasks.find((row) => row.id === editId);
    if (!found) return;
    editHandled.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deep-link sheet open, guarded above
    openEditModal(found);
    url.searchParams.delete('edit');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [isLoading, tasks]);


  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    setIsSubmitting(true);
    try {
      const recurrence: TaskRecurrenceRuleInput | null = hasRecurrence
        ? {
            frequency: recurrenceFrequency,
            interval: Math.max(1, parseInt(recurrenceInterval, 10) || 1),
          }
        : null;

      if (activeTask) {
        // Update existing task
        await apiClient.tasks.update(activeTask.id, {
          title: formTitle.trim(),
          description: formDescription.trim() || null,
          priority: formPriority,
          dueDate: formDueDate || null,
          dueTime: formDueTime || null,
          timezone: userTimezone,
          projectId: formProjectId || null,
          goalId: formGoalId || null,
          areaId: formAreaId || null,
          inInbox: formInInbox,
          checklist: formChecklist,
          recurrenceRule: recurrence,
        });
        showToast({ type: 'success', title: t('tasks.updateSuccess') });
      } else {
        // Create new task
        await apiClient.tasks.create({
          title: formTitle.trim(),
          description: formDescription.trim() || null,
          priority: formPriority,
          dueDate: formDueDate || null,
          dueTime: formDueTime || null,
          timezone: userTimezone,
          projectId: formProjectId || null,
          goalId: formGoalId || null,
          areaId: formAreaId || null,
          inInbox: formInInbox,
          checklist: formChecklist,
          recurrenceRule: recurrence,
        });
        showToast({ type: 'success', title: t('tasks.createSuccess') });
      }

      setIsModalOpen(false);
      fetchTasks();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteTask = async (task: TaskDto) => {
    try {
      const res = await apiClient.tasks.complete(task.id);
      showToast({
        type: 'success',
        title: res.nextTask
          ? t('tasks.completeRecurringAdvanced')
          : t('tasks.completeSuccess'),
      });
      fetchTasks();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  // Ticking a subtask straight from the card, without opening Edit.
  const handleToggleChecklistItem = async (
    task: TaskDto,
    item: { id: string; isCompleted: boolean }
  ) => {
    try {
      await apiClient.tasks.updateChecklistItem(task.id, item.id, {
        isCompleted: !item.isCompleted,
      });
      fetchTasks();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleDeleteTask = async () => {
    if (!activeTask) return;

    setIsSubmitting(true);
    try {
      await apiClient.tasks.delete(activeTask.id);
      showToast({ type: 'success', title: t('tasks.deleteSuccess') });
      setIsDeleteModalOpen(false);
      setActiveTask(null);
      fetchTasks();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const addChecklistItem = () => {
    if (!newChecklistText.trim()) return;
    setFormChecklist((prev) => [
      ...prev,
      { title: newChecklistText.trim(), isCompleted: false },
    ]);
    setNewChecklistText('');
  };

  const toggleChecklistItem = (index: number) => {
    setFormChecklist((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, isCompleted: !item.isCompleted } : item
      )
    );
  };

  const removeChecklistItem = (index: number) => {
    setFormChecklist((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Filter tasks by search query
  const filteredTasks = tasks.filter((task) =>
    task.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // One focus per screen: the task that most needs doing now, and the only
  // filled button on the page. Overdue beats due today beats everything else,
  // and priority breaks the tie inside a bucket.
  const todayStr = getLocalDateString(userTimezone);
  const isOpen = (task: TaskDto) => task.status !== 'DONE' && task.status !== 'CANCELLED';
  const PRIORITY_RANK: Record<string, number> = { P1_URGENT: 0, P2_HIGH: 1, P3_MEDIUM: 2, P4_LOW: 3 };
  const urgency = (task: TaskDto): number => {
    const due = task.dueDate ? task.dueDate.split('T')[0] : null;
    const bucket = due && due < todayStr ? 0 : due === todayStr ? 1 : 2;
    return bucket * 10 + (PRIORITY_RANK[task.priority] ?? 3);
  };
  const focusTask = filteredTasks.filter(isOpen).sort((a, b) => urgency(a) - urgency(b))[0] ?? null;
  // The rows describe what is left once the focus carries the next thing.
  const listTasks = filteredTasks
    .filter((task) => task.id !== focusTask?.id)
    .sort((a, b) => {
      const openA = isOpen(a) ? 0 : 1;
      const openB = isOpen(b) ? 0 : 1;
      if (openA !== openB) return openA - openB;
      return urgency(a) - urgency(b);
    });
  const projectNameOf = (task: TaskDto): string | null =>
    (task as TaskX).project?.name ??
    projects.find((project) => project.id === task.projectId)?.name ??
    null;
  const goalNameOf = (task: TaskDto): string | null =>
    (task as TaskX).goal?.title ?? goals.find((goal) => goal.id === task.goalId)?.title ?? null;

  // The list is read by when the work falls due, not as one column of
  // everything: overdue first, then today, then the rest of the week, then
  // later, and what is already done last.
  const weekAhead = new Date();
  weekAhead.setDate(weekAhead.getDate() + 7);
  const weekAheadStr = getLocalDateString(userTimezone, weekAhead);
  const groups: { key: string; label: string; tone: Tone; icon: React.ReactNode; items: TaskDto[] }[] = [
    { key: 'overdue', label: t('homeDash.overdue'), tone: 'danger', icon: <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />, items: [] },
    { key: 'today', label: t('tasks.groupToday'), tone: 'accent', icon: <CalendarDays size={17} strokeWidth={1.9} aria-hidden="true" />, items: [] },
    { key: 'week', label: t('homeDash.thisWeek'), tone: 'purple', icon: <CalendarRange size={17} strokeWidth={1.9} aria-hidden="true" />, items: [] },
    { key: 'later', label: t('tasks.groupLater'), tone: 'teal', icon: <Clock size={17} strokeWidth={1.9} aria-hidden="true" />, items: [] },
    { key: 'done', label: t('homeDash.completed'), tone: 'success', icon: <CheckCircle2 size={17} strokeWidth={1.9} aria-hidden="true" />, items: [] },
  ];
  for (const task of listTasks) {
    const dueOn = task.dueDate ? task.dueDate.split('T')[0] : null;
    const finished = task.status === 'DONE' || task.status === 'CANCELLED';
    const bucket = finished
      ? 'done'
      : !dueOn
        ? 'later'
        : dueOn < todayStr
          ? 'overdue'
          : dueOn === todayStr
            ? 'today'
            : dueOn <= weekAheadStr
              ? 'week'
              : 'later';
    groups.find((group) => group.key === bucket)!.items.push(task);
  }

  return (
    <Page>
      <PageHead
        title={t('tasks.title')}
        subtitle={t('tasks.subtitle')}
        icon={<ListChecks size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="accent"
      >
        <Button onClick={openCreateModal}>+ {t('tasks.create')}</Button>
      </PageHead>

      <div className="ui-toolbar">
        <div className="ui-toolbar-search">
          <SearchField
            id="tasks-search"
            placeholder={t('tasks.searchPlaceholder')}
            value={searchQuery}
            onChange={setSearchQuery}
          />
        </div>

        {/* One filter pattern on both screens and on both platforms: a row of
            chips. At phone width two closed dropdowns hide which filter is on
            and cost a tap to find out, and the phone already filters with
            chips, so web follows it. */}
        {(
          [
            ['ALL', t('tasks.allStatuses')],
            ['TODO', t('tasks.toDo')],
            ['IN_PROGRESS', t('tasks.inProgress')],
            ['BLOCKED', t('tasks.blocked')],
            ['DONE', t('tasks.completed')],
            ['CANCELLED', t('tasks.cancelled')],
          ] as const
        ).map(([value, label]) => (
          <FilterChip key={value} active={statusFilter === value} onClick={() => setStatusFilter(value)}>
            {label}
          </FilterChip>
        ))}
        {(
          [
            ['ALL', t('tasks.allPriorities')],
            ...(['P1_URGENT', 'P2_HIGH', 'P3_MEDIUM', 'P4_LOW'] as const).map(
              (value) => [value, enumLabel(t, value, TASK_PRIORITY_KEYS)] as const
            ),
          ] as const
        ).map(([value, label]) => (
          <FilterChip key={value} active={priorityFilter === value} onClick={() => setPriorityFilter(value)}>
            {label}
          </FilterChip>
        ))}
      </div>

      <AreaFilterChips value={areaFilter} onChange={setAreaFilter} />

      {focusTask ? (
        <FocusCard
          label={t('home.nextUp')}
          title={displayText(focusTask.title)}
          meta={
            <>
              {projectNameOf(focusTask) ? <span>{projectNameOf(focusTask)}</span> : null}
              {/* The card carries the same marks as the list row for the same
                  task: the pill says late, the date says how late. */}
              {focusTask.dueDate ? (
                <span
                  style={{
                    color:
                      focusTask.dueDate.split('T')[0] < todayStr ? 'var(--home-danger)' : undefined,
                  }}
                >
                  {formatDate(focusTask.dueDate, locale)}
                </span>
              ) : null}
              {focusTask.dueDate && focusTask.dueDate.split('T')[0] < todayStr ? (
                <Chip tone="late">{t('home.chipLate')}</Chip>
              ) : (
                <span>{enumLabel(t, focusTask.priority, TASK_PRIORITY_KEYS)}</span>
              )}
            </>
          }
          onOpen={() => router.push(`/tasks/${focusTask.id}`)}
          actions={<Button onClick={() => handleCompleteTask(focusTask)}>{t('home.markDone')}</Button>}
        />
      ) : null}

      {isLoading || error || filteredTasks.length === 0 ? (
        <Card>
        {isLoading ? (
          <EmptyLine>{t('common.loading')}</EmptyLine>
        ) : error ? (
          <EmptyState
            title={t('common.error')}
            description={error}
            action={<Button onClick={fetchTasks}>{t('common.retry')}</Button>}
          />
        ) : (
          <EmptyState
            title={t('tasks.emptyTitle')}
            description={t('tasks.emptyDescription')}
            action={<Button onClick={openCreateModal}>+ {t('tasks.create')}</Button>}
          />
        )}
        </Card>
      ) : listTasks.length === 0 ? (
        <Card>
          <EmptyLine>{t('tasks.focusOnly')}</EmptyLine>
        </Card>
      ) : (
        groups
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <Card key={group.key}>
              <CardHead>
                <CardTitle icon={group.icon} tone={group.tone}>
                  {group.label} · {group.items.length}
                </CardTitle>
              </CardHead>
              <List>
            {(expandedGroups[group.key] ? group.items : group.items.slice(0, 4)).map((task) => {
              const isDone = task.status === 'DONE';
              const dueOn = task.dueDate ? task.dueDate.split('T')[0] : null;
              const isOverdue = Boolean(dueOn && dueOn < todayStr && !isDone && task.status !== 'CANCELLED');
              const projectName = projectNameOf(task);

              return (
                <Row
                  key={task.id}
                  check={
                    <Check
                      checked={isDone}
                      disabled={isDone}
                      label={isDone ? t('tasks.completed') : t('home.markDone')}
                      onChange={() => handleCompleteTask(task)}
                    />
                  }
                  title={displayText(task.title)}
                  overdue={isOverdue}
                  done={isDone}
                  meta={
                    <>
                      {/* The project is context, not the row's job: it is in
                          the task's own sheet, and on a phone it is what pushes
                          the meta line onto a second row. */}
                      <ContextMeta projectName={projectName} goalName={goalNameOf(task)} area={(task as TaskX).area} inInbox={Boolean((task as TaskX).inboxAt)} />
                      {/* A late row keeps the date, because how late it is
                          decides what he does about it, and the pill takes the
                          slot the priority held. */}
                      {/* The date keeps its slot whether or not the row is
                          late, so a column of rows can be read down; the pill
                          takes the priority's slot rather than the date's. */}
                      {task.dueDate ? <span>{formatDate(task.dueDate, locale)}</span> : null}
                      {isOverdue ? (
                        <Chip tone="late">{t('home.chipLate')}</Chip>
                      ) : (
                        <span>{enumLabel(t, task.priority, TASK_PRIORITY_KEYS)}</span>
                      )}
                      {task.recurrenceRule ? (
                        <span>{enumLabel(t, task.recurrenceRule.frequency, RECURRENCE_KEYS)}</span>
                      ) : null}
                      {task.checklist && task.checklist.length > 0 ? (
                        <span className="ui-checklist">
                          {task.checklist.map((item) => (
                            <span key={item.id} className="ui-checklist-item">
                              <Check
                                checked={item.isCompleted}
                                label={item.title}
                                onChange={() => handleToggleChecklistItem(task, item)}
                              />
                              <span dir="auto" className={item.isCompleted ? 'ui-row-title--done' : undefined}>
                                {displayText(item.title)}
                              </span>
                            </span>
                          ))}
                        </span>
                      ) : null}
                    </>
                  }
                  onOpen={() => router.push(`/tasks/${task.id}`)}
                />
              );
            })}
              </List>
              {group.items.length > 4 ? (
                <button
                  type="button"
                  className="ui-show-more"
                  aria-expanded={Boolean(expandedGroups[group.key])}
                  onClick={() =>
                    setExpandedGroups((prev) => ({ ...prev, [group.key]: !prev[group.key] }))
                  }
                >
                  {expandedGroups[group.key]
                    ? t('tasks.showLess')
                    : t('tasks.showMore', { count: group.items.length - 4 })}
                </button>
              ) : null}
            </Card>
          ))
      )}

      <Sheet
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={activeTask ? t('tasks.edit') : t('tasks.create')}
        footer={
          <div className="ui-sheet-actions ui-sheet-actions--split">
            {activeTask ? (
              <Button
                variant="ghost"
                className="ui-button--danger"
                onClick={() => {
                  setIsModalOpen(false);
                  setIsDeleteModalOpen(true);
                }}
              >
                {t('common.delete')}
              </Button>
            ) : (
              <span />
            )}
            <span className="ui-sheet-actions-end">
              <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button form="task-sheet-form" type="submit" disabled={isSubmitting}>
                {t('common.save')}
              </Button>
            </span>
          </div>
        }
      >
        <form id="task-sheet-form" onSubmit={handleSaveTask} className="ui-form">
          <Field label={t('tasks.nameLabel')} htmlFor="task-form-title">
            <TextInput
              id="task-form-title"
              value={formTitle}
              onChange={(event) => setFormTitle(event.target.value)}
              required
              autoFocus
            />
          </Field>

          <Field label={t('tasks.description')} htmlFor="task-form-description">
            <TextArea
              id="task-form-description"
              value={formDescription}
              onChange={(event) => setFormDescription(event.target.value)}
              rows={3}
            />
          </Field>

          <div className="ui-form-grid ui-form-grid--3">
            <Field label={t('tasks.priority')} htmlFor="task-form-priority">
              <SelectInput
                id="task-form-priority"
                value={formPriority}
                onChange={(event) => setFormPriority(event.target.value as TaskPriority)}
                options={(['P1_URGENT', 'P2_HIGH', 'P3_MEDIUM', 'P4_LOW'] as const).map((value) => ({
                  value,
                  label: enumLabel(t, value, TASK_PRIORITY_KEYS),
                }))}
              />
            </Field>

            <Field label={t('tasks.dueDate')} htmlFor="task-form-duedate">
              <TextInput
                id="task-form-duedate"
                type="date"
                value={formDueDate}
                onChange={(event) => setFormDueDate(event.target.value)}
              />
            </Field>

            <Field label={t('tasks.dueTime')} htmlFor="task-form-duetime">
              <TextInput
                id="task-form-duetime"
                type="time"
                value={formDueTime}
                onChange={(event) => setFormDueTime(event.target.value)}
              />
            </Field>
          </div>

          <div className="ui-form-grid">
            <Field label={t('tasks.project')}>
              <EntityPicker
                type="project"
                value={formProjectId || null}
                valueLabel={projects.find((project) => project.id === formProjectId)?.name ?? null}
                label={t('tasks.project')}
                onChange={(id) => setFormProjectId(id ?? '')}
              />
            </Field>

            <Field label={t('tasks.goal')}>
              <EntityPicker
                type="goal"
                value={formGoalId || null}
                valueLabel={goals.find((goal) => goal.id === formGoalId)?.title ?? null}
                label={t('tasks.goal')}
                onChange={(id) => setFormGoalId(id ?? '')}
              />
            </Field>

            <Field label={t('connected.area.label')}>
              <EntityPicker
                type="area"
                value={formAreaId || null}
                label={t('connected.area.label')}
                onChange={(id) => setFormAreaId(id ?? '')}
              />
            </Field>

            <Field label={t('connected.inbox.title')}>
              <label className="cx-check-row">
                <input
                  type="checkbox"
                  checked={formInInbox}
                  onChange={(event) => setFormInInbox(event.target.checked)}
                />
                <span>{t('connected.form.saveToInbox')}</span>
              </label>
            </Field>
          </div>

          <Field label={t('tasks.checklist')} htmlFor="task-checklist-input">
            <div className="ui-inline">
              <TextInput
                id="task-checklist-input"
                placeholder={t('tasks.addChecklistItem')}
                value={newChecklistText}
                onChange={(event) => setNewChecklistText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addChecklistItem();
                  }
                }}
              />
              <Button variant="ghost" onClick={addChecklistItem}>
                +
              </Button>
            </div>
          </Field>

          {formChecklist.length > 0 ? (
            <List>
              {formChecklist.map((item, index) => (
                <Row
                  key={`${item.title}-${index}`}
                  check={
                    <Check
                      checked={Boolean(item.isCompleted)}
                      label={item.title}
                      onChange={() => toggleChecklistItem(index)}
                    />
                  }
                  title={item.title}
                  done={Boolean(item.isCompleted)}
                  actions={
                    <RowAction danger onClick={() => removeChecklistItem(index)}>
                      {t('common.delete')}
                    </RowAction>
                  }
                />
              ))}
            </List>
          ) : null}

          <div className="ui-sheet-divider">
            <label className="ui-inline-label">
              <input
                type="checkbox"
                aria-label={t('tasks.repeatTask')}
                checked={hasRecurrence}
                onChange={(event) => setHasRecurrence(event.target.checked)}
              />
              <span>{t('tasks.repeatTask')}</span>
            </label>

            {hasRecurrence ? (
              <div className="ui-form-grid" style={{ marginTop: 10 }}>
                <Field label={t('tasks.frequency')} htmlFor="task-recurrence-freq">
                  <SelectInput
                    id="task-recurrence-freq"
                    value={recurrenceFrequency}
                    onChange={(event) => setRecurrenceFrequency(event.target.value as RecurrenceFrequency)}
                    options={[
                      { value: 'DAILY', label: t('tasks.recurrenceDaily') },
                      { value: 'WEEKLY', label: t('tasks.recurrenceWeekly') },
                      { value: 'MONTHLY', label: t('tasks.recurrenceMonthly') },
                      { value: 'YEARLY', label: t('tasks.recurrenceYearly') },
                    ]}
                  />
                </Field>
                <Field label={t('tasks.interval')} htmlFor="task-recurrence-interval">
                  <TextInput
                    id="task-recurrence-interval"
                    type="number"
                    min="1"
                    value={recurrenceInterval}
                    onChange={(event) => setRecurrenceInterval(event.target.value)}
                  />
                </Field>
              </div>
            ) : null}
          </div>


        </form>
      </Sheet>

      <Sheet
        open={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={t('tasks.deleteConfirmTitle')}
      >
        <p className="ui-empty-desc">{t('tasks.deleteConfirmDesc')}</p>
        <div className="ui-sheet-actions">
          <Button variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleDeleteTask} disabled={isSubmitting}>
            {t('common.delete')}
          </Button>
        </div>
      </Sheet>
    </Page>
  );
}
