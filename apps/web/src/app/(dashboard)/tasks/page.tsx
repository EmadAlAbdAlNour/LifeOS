'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { enumLabel, RECURRENCE_KEYS, TASK_PRIORITY_KEYS } from '@/lib/i18n/enums';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth/auth-context';
import { getLocalDateString } from '@/lib/timezone';
import type {
  TaskDto,
  TaskPriority,
  RecurrenceFrequency,
  ChecklistItemInput,
  TaskRecurrenceRuleInput,
  ProjectDto,
  GoalDto,
} from '@lifeos/contracts';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { Check, Calendar, Repeat, CheckSquare, X } from 'lucide-react';

export default function TasksPage() {
  const { t, locale } = useTranslation();
  const { showToast } = useToast();
  const { user } = useAuth();
  // Due times are wall-clock in the user's own timezone, so the task carries
  // that timezone alongside the time instead of dropping it.
  const userTimezone = user?.preferences?.timezone ?? 'UTC';

  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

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
  const [formChecklist, setFormChecklist] = useState<ChecklistItemInput[]>([]);
  const [newChecklistText, setNewChecklistText] = useState('');
  const [hasRecurrence, setHasRecurrence] = useState(false);
  const [recurrenceFrequency, setRecurrenceFrequency] = useState<RecurrenceFrequency>('WEEKLY');
  const [recurrenceInterval, setRecurrenceInterval] = useState('1');

  const fetchTasks = useCallback(async () => {
    try {
      const filter: Record<string, string | number | boolean | undefined> = {};
      if (statusFilter !== 'ALL') filter.status = statusFilter;
      if (priorityFilter !== 'ALL') filter.priority = priorityFilter;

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
  }, [statusFilter, priorityFilter, t]);

  useEffect(() => {
    let active = true;
    const filter: Record<string, string | number | boolean | undefined> = {};
    if (statusFilter !== 'ALL') filter.status = statusFilter;
    if (priorityFilter !== 'ALL') filter.priority = priorityFilter;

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
  }, [statusFilter, priorityFilter, t]);

  const openCreateModal = () => {
    setActiveTask(null);
    setFormTitle('');
    setFormDescription('');
    setFormPriority('P3_MEDIUM');
    setFormDueDate('');
    setFormDueTime('');
    setFormProjectId('');
    setFormGoalId('');
    setFormChecklist([]);
    setNewChecklistText('');
    setHasRecurrence(false);
    setRecurrenceFrequency('WEEKLY');
    setRecurrenceInterval('1');
    setIsModalOpen(true);
  };

  const openEditModal = (task: TaskDto) => {
    setActiveTask(task);
    setFormTitle(task.title);
    setFormDescription(task.description || '');
    setFormPriority(task.priority);
    setFormDueDate(task.dueDate ? task.dueDate.split('T')[0] : '');
    setFormDueTime(task.dueTime ?? '');
    setFormProjectId(task.projectId || '');
    setFormGoalId(task.goalId || '');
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

  return (
    <div className="receipt-page">
      <div className="receipt-page-inner" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 'var(--space-4)',
        }}
      >
        <div>
          <h1
            style={{
              fontSize: 'var(--font-size-2xl)',
              fontWeight: 'var(--font-weight-bold)',
              letterSpacing: '-0.02em',
              color: 'var(--color-text-primary)',
            }}
          >
            {t('tasks.title')}
          </h1>
          <p
            style={{
              fontSize: 'var(--font-size-sm)',
              color: 'var(--color-text-secondary)',
              marginTop: 'var(--space-1)',
            }}
          >
            {t('tasks.subtitle')}
          </p>
        </div>

        <Button variant="primary" onClick={openCreateModal}>
          + {t('tasks.create')}
        </Button>
      </div>

      {/* Filters Bar */}
      <Card className="filter-row">
        <CardContent
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 'var(--space-4)',
            alignItems: 'center',
            // One ruled band, so the fields sit on the rule, not in a box.
            padding: 'var(--space-3) 0',
          }}
        >
          <div style={{ flex: 1, minWidth: '200px' }}>
            <Input
              id="tasks-search"
              aria-label={t('common.search')}
              placeholder={t('common.search')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ flex: '1 1 150px', minWidth: '150px' }}>
            <Select
              id="tasks-status-filter"
              aria-label={t('tasks.filterByStatus') || 'Filter by status'}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'ALL', label: t('tasks.allStatuses') },
                { value: 'TODO', label: 'To Do' },
                { value: 'IN_PROGRESS', label: t('tasks.inProgress') },
                { value: 'BLOCKED', label: 'Blocked' },
                { value: 'DONE', label: t('tasks.completed') },
                { value: 'CANCELLED', label: t('tasks.cancelled') },
              ]}
            />
          </div>

          <div style={{ flex: '1 1 150px', minWidth: '150px' }}>
            <Select
              id="tasks-priority-filter"
              aria-label={t('tasks.filterByPriority') || 'Filter by priority'}
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              options={[
                { value: 'ALL', label: t('tasks.allPriorities') },
                ...(['P1_URGENT', 'P2_HIGH', 'P3_MEDIUM', 'P4_LOW'] as const).map((value) => ({
                  value,
                  label: enumLabel(t, value, TASK_PRIORITY_KEYS),
                })),
              ]}
            />
          </div>
        </CardContent>
      </Card>

      {/* Tasks List */}
      {isLoading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <Skeleton height="70px" />
          <Skeleton height="70px" />
          <Skeleton height="70px" />
        </div>
      ) : error ? (
        <EmptyState
          title={t('common.error')}
          description={error}
          action={
            <Button variant="primary" onClick={fetchTasks}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          title={t('tasks.emptyTitle')}
          description={t('tasks.emptyDescription')}
          action={
            <Button variant="primary" onClick={openCreateModal}>
              + {t('tasks.create')}
            </Button>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {filteredTasks.map((task) => {
            const isDone = task.status === 'DONE';
            // "Today" is the user's own calendar day, not the server's: a task
            // due today is not late, and one due yesterday is.
            const todayStr = getLocalDateString(userTimezone);
            const isOverdue =
              task.dueDate &&
              task.dueDate.split('T')[0] < todayStr &&
              !isDone &&
              task.status !== 'CANCELLED';

            return (
              <Card
                key={task.id}
                style={{
                  // A slip is paper: no colour on its edge. Priority lives in
                  // its badge and an overdue date already prints in red ink.
                  opacity: isDone ? 0.7 : 1,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 'var(--space-4) var(--space-5)',
                    gap: 'var(--space-4)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flex: 1 }}>
                    <button
                      type="button"
                      onClick={() => handleCompleteTask(task)}
                      disabled={isDone}
                      aria-label={isDone ? 'Completed' : 'Mark complete'}
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: 'var(--radius-full)',
                        border: isDone
                          ? 'none'
                          : '2px solid var(--color-border-subtle)',
                        backgroundColor: isDone
                          ? 'var(--color-status-success)'
                          : 'transparent',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.8rem',
                        cursor: isDone ? 'default' : 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      {isDone && <Check size={12} strokeWidth={3} />}
                    </button>

                    <div>
                      <div
                        dir="auto"
                        style={{
                          fontWeight: 'var(--font-weight-medium)',
                          fontSize: 'var(--font-size-base)',
                          textDecoration: isDone ? 'line-through' : 'none',
                          color: isDone ? 'var(--color-text-secondary)' : 'var(--color-text-primary)',
                        }}
                      >
                        {task.title}
                      </div>

                      {task.description && (
                        <div
                          dir="auto"
                          style={{
                            fontSize: 'var(--font-size-xs)',
                            color: 'var(--color-text-secondary)',
                            marginTop: 'var(--space-1)',
                          }}
                        >
                          {task.description}
                        </div>
                      )}

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 'var(--space-2)',
                          marginTop: 'var(--space-2)',
                          flexWrap: 'wrap',
                        }}
                      >
                        <Badge
                          variant={
                            isDone || task.status === 'CANCELLED'
                              ? 'neutral'
                              : task.priority === 'P1_URGENT'
                              ? 'danger'
                              : task.priority === 'P2_HIGH'
                              ? 'warning'
                              : 'neutral'
                          }
                          size="sm"
                        >
                          {enumLabel(t, task.priority, TASK_PRIORITY_KEYS)}
                        </Badge>

                        {task.dueDate && (
                          <span
                            style={{
                              fontSize: 'var(--font-size-xs)',
                              color: isOverdue ? 'var(--color-status-danger)' : 'var(--color-text-secondary)',
                              fontWeight: isOverdue ? 'var(--font-weight-semibold)' : 'normal',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <Calendar size={12} />
                            <span>{formatDate(task.dueDate, locale)}</span>
                          </span>
                        )}

                        {task.recurrenceRule && (
                          <Badge variant="info" size="sm">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Repeat size={11} />
                              <span>{enumLabel(t, task.recurrenceRule.frequency, RECURRENCE_KEYS)}</span>
                            </span>
                          </Badge>
                        )}

                        {task.checklist && task.checklist.length > 0 && (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 'var(--space-1)',
                              width: '100%',
                            }}
                          >
                            <span
                              style={{
                                fontSize: 'var(--font-size-xs)',
                                color: 'var(--color-text-tertiary)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              <CheckSquare size={12} />
                              <span>{task.checklist.filter((i) => i.isCompleted).length}/{task.checklist.length}</span>
                            </span>
                            {task.checklist.map((item) => (
                              <label
                                key={item.id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 'var(--space-2)',
                                  fontSize: 'var(--font-size-xs)',
                                  color: 'var(--color-text-secondary)',
                                  cursor: 'pointer',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={item.isCompleted}
                                  onChange={() => handleToggleChecklistItem(task, item)}
                                  aria-label={item.title}
                                />
                                <span
                                  style={{
                                    textDecoration: item.isCompleted ? 'line-through' : 'none',
                                  }}
                                >
                                  {item.title}
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <Button variant="ghost" size="sm" onClick={() => openEditModal(task)}>
                      {t('common.edit')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setActiveTask(task);
                        setIsDeleteModalOpen(true);
                      }}
                      style={{ color: 'var(--color-status-danger)' }}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Task Edit/Create Modal */}
      <Dialog
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={activeTask ? t('tasks.edit') : t('tasks.create')}
        maxWidth="600px"
      >
        <form onSubmit={handleSaveTask} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="task-form-title"
            label={t('tasks.title')}
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            required
            autoFocus
          />

          <div>
            <label
              htmlFor="task-form-description"
              style={{
                display: 'block',
                fontSize: 'var(--font-size-sm)',
                fontWeight: 'var(--font-weight-medium)',
                marginBottom: 'var(--space-1)',
                color: 'var(--color-text-primary)',
              }}
            >
              {t('tasks.description')}
            </label>
            <textarea
              id="task-form-description"
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              rows={3}
              style={{
                width: '100%',
                padding: 'var(--space-2) var(--space-3)',
                backgroundColor: 'var(--color-bg-surface)',
                border: '1px solid var(--color-border-subtle)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-text-primary)',
                fontSize: 'var(--font-size-sm)',
                fontFamily: 'inherit',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-4)' }}>
            <Select
              id="task-form-priority"
              label={t('tasks.priority')}
              value={formPriority}
              onChange={(e) => setFormPriority(e.target.value as TaskPriority)}
              options={(['P1_URGENT', 'P2_HIGH', 'P3_MEDIUM', 'P4_LOW'] as const).map((value) => ({
                value,
                label: enumLabel(t, value, TASK_PRIORITY_KEYS),
              }))}
            />

            <Input
              id="task-form-duedate"
              type="date"
              label={t('tasks.dueDate')}
              value={formDueDate}
              onChange={(e) => setFormDueDate(e.target.value)}
            />

            <Input
              id="task-form-duetime"
              type="time"
              label={t('tasks.dueTime')}
              value={formDueTime}
              onChange={(e) => setFormDueTime(e.target.value)}
            />
          </div>

          {/* Project & Goal Links */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <Select
              id="task-form-project"
              label={t('tasks.project')}
              value={formProjectId}
              onChange={(e) => setFormProjectId(e.target.value)}
              options={[
                { value: '', label: t('tasks.none') },
                ...projects.map((p) => ({ value: p.id, label: p.name })),
              ]}
            />

            <Select
              id="task-form-goal"
              label={t('tasks.goal')}
              value={formGoalId}
              onChange={(e) => setFormGoalId(e.target.value)}
              options={[
                { value: '', label: t('tasks.none') },
                ...goals.map((g) => ({ value: g.id, label: g.title })),
              ]}
            />
          </div>

          {/* Checklist Items */}
          <div>
            <span style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-medium)', display: 'block', marginBottom: 'var(--space-2)' }}>
              {t('tasks.checklist')}
            </span>
            <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
              <Input
                id="task-checklist-input"
                placeholder={t('tasks.addChecklistItem')}
                value={newChecklistText}
                onChange={(e) => setNewChecklistText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addChecklistItem();
                  }
                }}
              />
              <Button type="button" variant="secondary" onClick={addChecklistItem}>
                +
              </Button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              {formChecklist.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 'var(--space-1) var(--space-2)',
                    backgroundColor: 'var(--color-bg-elevated)',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: 'var(--font-size-sm)',
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={item.isCompleted || false}
                      onChange={() => toggleChecklistItem(idx)}
                    />
                    <span style={{ textDecoration: item.isCompleted ? 'line-through' : 'none' }}>
                      {item.title}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeChecklistItem(idx)}
                    style={{ background: 'none', border: 'none', color: 'var(--color-text-tertiary)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Recurrence Rule Settings */}
          <div style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: 'var(--space-3)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                aria-label={t('tasks.repeatTask')}
                checked={hasRecurrence}
                onChange={(e) => setHasRecurrence(e.target.checked)}
              />
              <span style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-medium)' }}>
                {t('tasks.repeatTask')}
              </span>
            </label>

            {hasRecurrence && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginTop: 'var(--space-3)' }}>
                <Select
                  id="task-recurrence-freq"
                  label={t('tasks.frequency')}
                  value={recurrenceFrequency}
                  onChange={(e) => setRecurrenceFrequency(e.target.value as RecurrenceFrequency)}
                  options={[
                    { value: 'DAILY', label: 'Daily' },
                    { value: 'WEEKLY', label: 'Weekly' },
                    { value: 'MONTHLY', label: 'Monthly' },
                    { value: 'YEARLY', label: 'Yearly' },
                  ]}
                />
                <Input
                  id="task-recurrence-interval"
                  type="number"
                  min="1"
                  label={t('tasks.interval')}
                  value={recurrenceInterval}
                  onChange={(e) => setRecurrenceInterval(e.target.value)}
                />
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={t('tasks.deleteConfirmTitle')}
      >
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-6)' }}>
          {t('tasks.deleteConfirmDesc')}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
          <Button variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={handleDeleteTask} isLoading={isSubmitting}>
            {t('common.delete')}
          </Button>
        </div>
      </Dialog>
      </div>
    </div>
  );
}
