'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { apiClient } from '@/lib/api';
import type { DailyPlanningSnapshotDto, TaskDto, HabitWithScheduleDto, TaskPriority } from '@lifeos/contracts';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { Plus, Check, Sparkles, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function HomeDashboardPage() {
  const { t, locale } = useTranslation();
  const { showToast } = useToast();

  const [snapshot, setSnapshot] = useState<DailyPlanningSnapshotDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Quick Action Dialog States
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);

  // Quick Task Form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('P3_MEDIUM');
  const [taskSubmitting, setTaskSubmitting] = useState(false);

  // Quick Note Form
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteSubmitting, setNoteSubmitting] = useState(false);

  // Quick Transaction Form
  const [txType, setTxType] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');
  const [txAmount, setTxAmount] = useState('');
  const [txCurrency, setTxCurrency] = useState<'USD' | 'EGP' | 'SYP'>('USD');
  const [txDescription, setTxDescription] = useState('');
  const [txSubmitting, setTxSubmitting] = useState(false);

  const fetchSnapshot = useCallback(async () => {
    try {
      const data = await apiClient.home.getSnapshot();
      setSnapshot(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('common.error');
      setError(msg);
    }
  }, [t]);

  useEffect(() => {
    let active = true;
    apiClient.home
      .getSnapshot()
      .then((data) => {
        if (active) setSnapshot(data);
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
  }, [t]);

  // Complete a task directly from the dashboard
  const handleCompleteTask = async (taskId: string) => {
    try {
      await apiClient.tasks.complete(taskId);
      showToast({
        type: 'success',
        title: t('tasks.completeSuccess'),
      });
      fetchSnapshot();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  // Quick check-in for a habit
  const handleHabitCheckIn = async (habit: HabitWithScheduleDto) => {
    try {
      await apiClient.habits.records.create({
        habitDefinitionId: habit.id,
        recordType: 'REGULAR_COMPLETION',
        contextNote: 'Quick check-in from dashboard',
      });
      showToast({
        type: 'success',
        title: t('habits.checkInSuccess'),
      });
      fetchSnapshot();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  // Create Quick Task
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;

    setTaskSubmitting(true);
    try {
      await apiClient.tasks.create({
        title: taskTitle.trim(),
        priority: taskPriority,
        dueDate: new Date().toISOString().split('T')[0],
      });
      showToast({ type: 'success', title: t('tasks.createSuccess') });
      setTaskTitle('');
      setIsTaskModalOpen(false);
      fetchSnapshot();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setTaskSubmitting(false);
    }
  };

  // Create Quick Note
  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;

    setNoteSubmitting(true);
    try {
      await apiClient.notes.create({
        title: noteTitle.trim(),
        content: noteContent.trim(),
      });
      showToast({ type: 'success', title: t('notes.createSuccess') });
      setNoteTitle('');
      setNoteContent('');
      setIsNoteModalOpen(false);
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setNoteSubmitting(false);
    }
  };

  // Create Quick Transaction
  const handleCreateTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txAmount || isNaN(Number(txAmount))) return;

    setTxSubmitting(true);
    try {
      const categories = await apiClient.finances.categories.list();
      const cat = categories.find((c) => c.type === txType) || categories[0];

      if (!cat) {
        showToast({
          type: 'error',
          title: t('common.error'),
          message: 'No finance category found. Please create one in Finances.',
        });
        return;
      }

      await apiClient.finances.transactions.create({
        type: txType,
        amount: Number(txAmount).toFixed(2),
        currency: txCurrency,
        categoryId: cat.id,
        date: new Date().toISOString().split('T')[0],
        description: txDescription.trim() || undefined,
      });
      showToast({ type: 'success', title: t('finances.createSuccess') });
      setTxAmount('');
      setTxDescription('');
      setIsTxModalOpen(false);
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setTxSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
        <Skeleton height="80px" />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-6)' }}>
          <Skeleton height="240px" />
          <Skeleton height="240px" />
        </div>
        <Skeleton height="200px" />
      </div>
    );
  }

  if (error || !snapshot) {
    return (
      <EmptyState
        title={t('common.error')}
        description={error || 'Failed to load dashboard data.'}
        action={
          <Button variant="primary" onClick={fetchSnapshot}>
            {t('common.retry')}
          </Button>
        }
      />
    );
  }

  const snapshotDate = snapshot.date ? new Date(snapshot.date) : new Date();
  const safeDate = isNaN(snapshotDate.getTime()) ? new Date() : snapshotDate;
  const formattedDate = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SY' : 'en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(safeDate);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Header & Quick Action Buttons */}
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
            {t('home.title')}
          </h1>
          <p
            style={{
              fontSize: 'var(--font-size-sm)',
              color: 'var(--color-text-secondary)',
              marginTop: 'var(--space-1)',
            }}
          >
            {formattedDate}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
          <Button variant="primary" size="sm" onClick={() => setIsTaskModalOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
            <Plus size={14} aria-hidden="true" />
            <span>+ {t('home.quickTask')}</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setIsNoteModalOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
            <Plus size={14} aria-hidden="true" />
            <span>+ {t('home.quickNote')}</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setIsTxModalOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
            <Plus size={14} aria-hidden="true" />
            <span>+ {t('home.quickTransaction')}</span>
          </Button>
        </div>
      </div>

      {/* Daily Progress Card */}
      <Card>
        <CardHeader>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <CardTitle>{t('home.dailyProgress')}</CardTitle>
            <span
              style={{
                fontSize: 'var(--font-size-lg)',
                fontWeight: 'var(--font-weight-bold)',
                color: 'var(--color-accent-primary)',
              }}
            >
              {Math.round(snapshot.dailyProgressPercentage)}%
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <ProgressBar value={snapshot.dailyProgressPercentage} size="lg" />
          <div
            style={{
              display: 'flex',
              gap: 'var(--space-6)',
              marginTop: 'var(--space-4)',
              fontSize: 'var(--font-size-xs)',
              color: 'var(--color-text-secondary)',
            }}
          >
            <div>
              <strong>{snapshot.completedTasksCount}</strong> / {snapshot.totalTasksCount}{' '}
              {t('home.tasksCompleted')}
            </div>
            <div>
              <strong>{snapshot.completedHabitsCount}</strong> / {snapshot.totalHabitsCount}{' '}
              {t('home.habitsCompleted')}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Overdue Tasks Alert (if any) */}
      {snapshot.overdueTasks.length > 0 && (
        <Card
          style={{
            borderInlineStart: '4px solid var(--color-status-danger)',
            backgroundColor: 'rgba(255, 69, 58, 0.04)',
          }}
        >
          <CardHeader>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <AlertTriangle size={18} color="var(--color-status-danger)" />
              <Badge variant="danger">{snapshot.overdueTasks.length}</Badge>
              <CardTitle style={{ color: 'var(--color-status-danger)' }}>
                {t('home.overdueTasks')}
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            {snapshot.overdueTasks.map((task: TaskDto) => (
              <div
                key={task.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: 'var(--space-2) var(--space-3)',
                  backgroundColor: 'var(--color-bg-surface)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border-subtle)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 'var(--font-weight-medium)', fontSize: 'var(--font-size-sm)' }}>
                    {task.title}
                  </div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-status-danger)' }}>
                    {task.dueDate ? formatDate(task.dueDate, locale) : ''}
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={() => handleCompleteTask(task.id)}>
                  {t('tasks.markComplete')}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Main Grid: Today's Priorities & Pending Habits */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)' }}>
        {/* Today's Priorities */}
        <Card>
          <CardHeader>
            <CardTitle>{t('home.priorities')}</CardTitle>
          </CardHeader>
          <CardContent>
            {snapshot.priorities.length === 0 ? (
              <EmptyState
                icon={<Sparkles size={36} color="var(--color-accent-primary)" />}
                title={t('home.noPriorities')}
                description={t('home.noPrioritiesDesc')}
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                {snapshot.priorities.map((task: TaskDto) => (
                  <div
                    key={task.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: 'var(--space-2) var(--space-3)',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--color-bg-elevated)',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-medium)' }}>
                        {task.title}
                      </div>
                      <Badge
                        variant={
                          task.priority === 'P1_URGENT'
                            ? 'danger'
                            : task.priority === 'P2_HIGH'
                            ? 'warning'
                            : 'neutral'
                        }
                        size="sm"
                      >
                        {task.priority}
                      </Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCompleteTask(task.id)}
                      aria-label={t('tasks.markComplete')}
                      style={{ padding: 'var(--space-1) var(--space-2)' }}
                    >
                      <Check size={16} />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending Habits */}
        <Card>
          <CardHeader>
            <CardTitle>{t('home.pendingHabits')}</CardTitle>
          </CardHeader>
          <CardContent>
            {snapshot.pendingHabits.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 size={36} color="var(--color-status-success)" />}
                title={t('home.noPendingHabits')}
                description={t('home.allHabitsDone')}
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                {snapshot.pendingHabits.map((habit: HabitWithScheduleDto) => (
                  <div
                    key={habit.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: 'var(--space-2) var(--space-3)',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--color-bg-elevated)',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-medium)' }}>
                        {habit.title}
                      </div>
                      <Badge variant={habit.type === 'POSITIVE' ? 'success' : 'warning'} size="sm">
                        {habit.type === 'POSITIVE' ? t('habits.positive') : t('habits.unwanted')}
                      </Badge>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => handleHabitCheckIn(habit)}>
                      {t('habits.checkIn')}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Upcoming 7-Day Deadlines */}
      {snapshot.upcomingDeadlines && snapshot.upcomingDeadlines.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t('home.upcomingDeadlines')}</CardTitle>
          </CardHeader>
          <CardContent>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              {snapshot.upcomingDeadlines.map((item) => (
                <div
                  key={`${item.type}-${item.id}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 'var(--space-2) var(--space-3)',
                    borderBottom: '1px solid var(--color-border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                    <Badge variant="neutral" size="sm">
                      {item.type}
                    </Badge>
                    <span style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-medium)' }}>
                      {item.title}
                    </span>
                  </div>
                  <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                    {formatDate(item.dueDate, locale)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Task Modal */}
      <Dialog
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        title={t('home.quickTask')}
      >
        <form onSubmit={handleCreateTask} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="quick-task-title"
            label={t('tasks.title')}
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            required
            autoFocus
          />
          <Select
            id="quick-task-priority"
            label={t('tasks.priority')}
            value={taskPriority}
            onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
            options={[
              { value: 'P1_URGENT', label: 'P1 - Urgent' },
              { value: 'P2_HIGH', label: 'P2 - High' },
              { value: 'P3_MEDIUM', label: 'P3 - Medium' },
              { value: 'P4_LOW', label: 'P4 - Low' },
            ]}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setIsTaskModalOpen(false)} type="button">
              {t('common.cancel')}
            </Button>
            <Button variant="primary" type="submit" isLoading={taskSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Quick Note Modal */}
      <Dialog
        isOpen={isNoteModalOpen}
        onClose={() => setIsNoteModalOpen(false)}
        title={t('home.quickNote')}
      >
        <form onSubmit={handleCreateNote} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="quick-note-title"
            label={t('notes.title')}
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            required
            autoFocus
          />
          <div>
            <label
              htmlFor="quick-note-content"
              style={{
                display: 'block',
                fontSize: 'var(--font-size-sm)',
                fontWeight: 'var(--font-weight-medium)',
                marginBottom: 'var(--space-1)',
                color: 'var(--color-text-primary)',
              }}
            >
              {t('notes.content')}
            </label>
            <textarea
              id="quick-note-content"
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              rows={4}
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
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setIsNoteModalOpen(false)} type="button">
              {t('common.cancel')}
            </Button>
            <Button variant="primary" type="submit" isLoading={noteSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Quick Transaction Modal */}
      <Dialog
        isOpen={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        title={t('home.quickTransaction')}
      >
        <form onSubmit={handleCreateTx} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Select
            id="quick-tx-type"
            label={t('finances.type')}
            value={txType}
            onChange={(e) => setTxType(e.target.value as 'INCOME' | 'EXPENSE')}
            options={[
              { value: 'EXPENSE', label: t('finances.expense') },
              { value: 'INCOME', label: t('finances.income') },
            ]}
          />
          <Input
            id="quick-tx-amount"
            label={t('finances.amount')}
            type="number"
            step="0.01"
            value={txAmount}
            onChange={(e) => setTxAmount(e.target.value)}
            required
            autoFocus
          />
          <Select
            id="quick-tx-currency"
            label={t('finances.currency')}
            value={txCurrency}
            onChange={(e) => setTxCurrency(e.target.value as 'USD' | 'EGP' | 'SYP')}
            options={[
              { value: 'USD', label: 'USD ($)' },
              { value: 'EGP', label: 'EGP (E£)' },
              { value: 'SYP', label: 'SYP (LS)' },
            ]}
          />
          <Input
            id="quick-tx-desc"
            label={t('finances.description')}
            value={txDescription}
            onChange={(e) => setTxDescription(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setIsTxModalOpen(false)} type="button">
              {t('common.cancel')}
            </Button>
            <Button variant="primary" type="submit" isLoading={txSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
