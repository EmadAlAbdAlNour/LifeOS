'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { enumLabel, GOAL_STATUS_KEYS, GOAL_VELOCITY_KEYS } from '@/lib/i18n/enums';
import { apiClient } from '@/lib/api';
import { keepWordHyphens } from '@/lib/text';
import { formatNumber } from '@/lib/i18n/format-duration';
import type { GoalDto, GoalStatus, GoalMetricType } from '@lifeos/contracts';
import { calculateNumericGoalProgress } from '@lifeos/contracts';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { DataText } from '@/components/ui/data-text';

export default function GoalsPage() {
  const { t, locale } = useTranslation();
  const { showToast } = useToast();

  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [metricFilter, setMetricFilter] = useState<string>('ALL');

  // Modals
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [isMilestoneModalOpen, setIsMilestoneModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [activeGoal, setActiveGoal] = useState<GoalDto | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Goal Form
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [goalCategory, setGoalCategory] = useState('');
  const [goalTargetDate, setGoalTargetDate] = useState('');
  const [goalMetricType, setGoalMetricType] = useState<GoalMetricType>('NUMERIC');
  const [goalInitialValue, setGoalInitialValue] = useState('0');
  const [goalCurrentValue, setGoalCurrentValue] = useState('0');
  const [goalTargetValue, setGoalTargetValue] = useState('100');
  const [goalUnit, setGoalUnit] = useState('');
  const [goalStatus, setGoalStatus] = useState<GoalStatus>('ACTIVE');

  // Milestone Form
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneTargetDate, setMilestoneTargetDate] = useState('');
  const [milestoneTargetValue, setMilestoneTargetValue] = useState('');

  const fetchGoals = useCallback(async () => {
    try {
      const filter: Record<string, string | number | boolean | undefined> = {};
      if (statusFilter !== 'ALL') filter.status = statusFilter;
      if (metricFilter !== 'ALL') filter.metricType = metricFilter;

      const data = await apiClient.goals.list(filter);
      setGoals(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }, [statusFilter, metricFilter, t]);

  useEffect(() => {
    let active = true;
    const filter: Record<string, string | number | boolean | undefined> = {};
    if (statusFilter !== 'ALL') filter.status = statusFilter;
    if (metricFilter !== 'ALL') filter.metricType = metricFilter;

    apiClient.goals
      .list(filter)
      .then((data) => {
        if (!active) return;
        setGoals(data);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : t('common.error'));
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [statusFilter, metricFilter, t]);

  const openCreateGoalModal = () => {
    setActiveGoal(null);
    setGoalTitle('');
    setGoalDesc('');
    setGoalCategory('');
    setGoalTargetDate('');
    setGoalMetricType('NUMERIC');
    setGoalInitialValue('0');
    setGoalCurrentValue('0');
    setGoalTargetValue('100');
    setGoalUnit('');
    setGoalStatus('ACTIVE');
    setIsGoalModalOpen(true);
  };

  const openEditGoalModal = (goal: GoalDto) => {
    setActiveGoal(goal);
    setGoalTitle(goal.title);
    setGoalDesc(goal.description || '');
    setGoalCategory(goal.category || '');
    setGoalTargetDate(goal.targetDate ? goal.targetDate.split('T')[0] : '');
    setGoalMetricType(goal.metricType);
    setGoalInitialValue(String(goal.initialValue ?? 0));
    setGoalCurrentValue(String(goal.currentValue ?? 0));
    setGoalTargetValue(String(goal.targetValue ?? 100));
    setGoalUnit(goal.unit || '');
    setGoalStatus(goal.status);
    setIsGoalModalOpen(true);
  };

  const openAddMilestoneModal = (goal: GoalDto) => {
    setActiveGoal(goal);
    setMilestoneTitle('');
    setMilestoneTargetDate('');
    setMilestoneTargetValue('');
    setIsMilestoneModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;

    // A current value past the target makes the progress bar meaningless, and
    // the API accepts it silently, so it is refused here.
    if (
      goalMetricType === 'NUMERIC' &&
      (parseFloat(goalCurrentValue) || 0) > (parseFloat(goalTargetValue) || 0)
    ) {
      showToast({ type: 'error', title: t('common.error'), message: t('goals.currentExceedsTarget') });
      return;
    }

    setIsSubmitting(true);
    try {
      const initVal = parseFloat(goalInitialValue) || 0;
      const currVal = parseFloat(goalCurrentValue) || 0;
      const targVal = parseFloat(goalTargetValue) || 100;

      if (activeGoal) {
        await apiClient.goals.update(activeGoal.id, {
          title: goalTitle.trim(),
          description: goalDesc.trim() || null,
          category: goalCategory.trim() || null,
          targetDate: goalTargetDate || null,
          initialValue: goalMetricType === 'NUMERIC' ? initVal : null,
          currentValue: goalMetricType === 'NUMERIC' ? currVal : null,
          targetValue: goalMetricType === 'NUMERIC' ? targVal : null,
          unit: goalMetricType === 'NUMERIC' ? goalUnit.trim() || null : null,
          status: goalStatus,
        });
        showToast({ type: 'success', title: t('goals.updateSuccess') });
      } else {
        await apiClient.goals.create({
          title: goalTitle.trim(),
          description: goalDesc.trim() || null,
          category: goalCategory.trim() || null,
          targetDate: goalTargetDate || null,
          metricType: goalMetricType,
          initialValue: goalMetricType === 'NUMERIC' ? initVal : null,
          currentValue: goalMetricType === 'NUMERIC' ? currVal : null,
          targetValue: goalMetricType === 'NUMERIC' ? targVal : null,
          unit: goalMetricType === 'NUMERIC' ? goalUnit.trim() || null : null,
          status: goalStatus,
        });
        showToast({ type: 'success', title: t('goals.createSuccess') });
      }

      setIsGoalModalOpen(false);
      fetchGoals();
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

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGoal || !milestoneTitle.trim()) return;

    setIsSubmitting(true);
    try {
      await apiClient.goals.addMilestone(activeGoal.id, {
        title: milestoneTitle.trim(),
        targetDate: milestoneTargetDate || null,
        targetValue: milestoneTargetValue ? parseFloat(milestoneTargetValue) : null,
      });
      showToast({ type: 'success', title: t('goals.milestoneAdded') });
      setIsMilestoneModalOpen(false);
      fetchGoals();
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

  const handleDeleteGoal = async () => {
    if (!activeGoal) return;

    setIsSubmitting(true);
    try {
      await apiClient.goals.delete(activeGoal.id);
      showToast({ type: 'success', title: t('goals.deleteSuccess') });
      setIsDeleteModalOpen(false);
      setActiveGoal(null);
      fetchGoals();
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

  const progressOf = (goal: GoalDto): number =>
    goal.metricType === 'NUMERIC'
      ? calculateNumericGoalProgress(goal.currentValue ?? 0, goal.initialValue ?? 0, goal.targetValue ?? 100)
      : goal.progressPercentage;

  // One focus per screen: the goal closest to being reached, so the screen
  // answers "what is nearly done" instead of listing everything equally loud.
  const reachable = goals
    .filter((goal) => goal.status === 'ACTIVE')
    .filter((goal) => progressOf(goal) < 100)
    .sort((a, b) => progressOf(b) - progressOf(a));
  const focusGoal = reachable[0] ?? goals.filter((goal) => goal.status === 'ACTIVE')[0] ?? null;
  const listGoals = goals.filter((goal) => goal.id !== focusGoal?.id);
  const fractionOf = (goal: GoalDto): string | null =>
    goal.metricType === 'NUMERIC' && goal.targetValue !== null && goal.targetValue !== undefined
      ? `${formatNumber(goal.currentValue ?? 0, locale, { grouping: true })} / ${formatNumber(goal.targetValue, locale, { grouping: true })} ${goal.unit || ''}`.trim()
      : null;

  return (
    <div className="receipt-page">
      <div className="receipt-page-inner" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* The title and the one way to add, both quieter than the focus. */}
      <div className="screen-head">
        <h1 className="screen-title">{t('goals.title')}</h1>
        <button type="button" className="screen-head-action" onClick={openCreateGoalModal}>
          + {t('goals.create')}
        </button>
      </div>

      {/* Filters size to their controls: a full-width rule around two selects
          is a box with nothing in it. */}
      <div className="screen-filters">
        <div><Select
              id="goals-status-filter"
              aria-label={t('goals.filterByStatus') || 'Filter by status'}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'ALL', label: t('goals.allStatuses') },
                { value: 'ACTIVE', label: 'Active' },
                { value: 'COMPLETED', label: 'Completed' },
                { value: 'ARCHIVED', label: 'Archived' },
              ]}
            /></div>
        <div><Select
              id="goals-metric-filter"
              aria-label={t('goals.filterByMetricType') || 'Filter by metric type'}
              value={metricFilter}
              onChange={(e) => setMetricFilter(e.target.value)}
              options={[
                { value: 'ALL', label: t('goals.allMetricTypes') },
                { value: 'NUMERIC', label: t('goals.numeric') },
                { value: 'TASK_AGGREGATE', label: t('goals.taskAggregate') },
                { value: 'HABIT_CONSISTENCY', label: t('goals.habitConsistency') },
              ]}
            /></div>
      </div>

      {focusGoal ? (
        <section className="home-hero" aria-label={t('goals.focusLabel')}>
          <span className="home-hero-label">{t('goals.focusLabel')}</span>
          <span className="home-hero-title"><DataText>{keepWordHyphens(focusGoal.title)}</DataText></span>
          <span className="home-hero-meta">
            <span>{enumLabel(t, focusGoal.status, GOAL_STATUS_KEYS)}</span>
            {focusGoal.velocityStatus ? (
              <span>{enumLabel(t, focusGoal.velocityStatus, GOAL_VELOCITY_KEYS)}</span>
            ) : null}
            {fractionOf(focusGoal) ? (
              <bdi className="receipt-numeric">{fractionOf(focusGoal)}</bdi>
            ) : null}
            {focusGoal.targetDate ? (
              <span className="receipt-numeric">{formatDate(focusGoal.targetDate, locale)}</span>
            ) : null}
          </span>
          <ProgressBar
            value={progressOf(focusGoal)}
            label={`${formatNumber(progressOf(focusGoal), locale)}%`}
            variant="primary"
          />
          <div className="home-hero-actions">
            <button
              type="button"
              className="home-hero-primary"
              onClick={() => openEditGoalModal(focusGoal)}
            >
              {t('goals.updateProgress')}
            </button>
            <button
              type="button"
              className="home-hero-link"
              data-danger="true"
              onClick={() => {
                setActiveGoal(focusGoal);
                setIsDeleteModalOpen(true);
              }}
            >
              {t('common.delete')}
            </button>
          </div>
        </section>
      ) : null}

      {/* Goals Grid */}
      {isLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 'var(--space-6)' }}>
          <Skeleton height="220px" />
          <Skeleton height="220px" />
        </div>
      ) : error ? (
        <EmptyState
          title={t('common.error')}
          description={error}
          action={
            <Button variant="primary" onClick={fetchGoals}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : goals.length === 0 ? (
        <EmptyState
          title={t('goals.emptyTitle')}
          description={t('goals.emptyDescription')}
          action={
            <Button variant="primary" onClick={openCreateGoalModal}>
              + {t('goals.create')}
            </Button>
          }
        />
      ) : (
        <ul className="screen-rows">
          {listGoals.map((goal) => {
            const progress = progressOf(goal);
            const fraction = fractionOf(goal);
            const milestones = goal.milestones ?? [];

            return (
              <li key={goal.id} className="screen-row">
                <div className="screen-row-main">
                  <span className="screen-row-title"><DataText>{keepWordHyphens(goal.title)}</DataText></span>
                  <span className="screen-row-meta">
                    <span>{enumLabel(t, goal.status, GOAL_STATUS_KEYS)}</span>
                    {goal.velocityStatus ? (
                      <span>{enumLabel(t, goal.velocityStatus, GOAL_VELOCITY_KEYS)}</span>
                    ) : null}
                    {fraction ? <bdi className="receipt-numeric">{fraction}</bdi> : null}
                    {goal.targetDate ? (
                      <span className="receipt-numeric">{formatDate(goal.targetDate, locale)}</span>
                    ) : null}
                  </span>

                  <ProgressBar
                    value={progress}
                    label={`${formatNumber(progress, locale)}%`}
                    variant={progress === 100 ? 'success' : 'primary'}
                  />

                  {milestones.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                      {milestones.map((m) => (
                        <span
                          key={m.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 'var(--space-2)',
                            fontSize: 'var(--font-size-xs)',
                            color: m.isCompleted ? 'var(--color-text-tertiary)' : 'var(--color-text-secondary)',
                            textDecoration: m.isCompleted ? 'line-through' : 'none',
                          }}
                        >
                          {m.isCompleted ? <span aria-hidden="true">✓</span> : null}
                          <DataText>{m.title}</DataText>
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="screen-row-actions">
                  <button
                    type="button"
                    className="screen-row-action"
                    onClick={() => openAddMilestoneModal(goal)}
                  >
                    + {t('goals.addMilestone')}
                  </button>
                  <button type="button" className="screen-row-action" onClick={() => openEditGoalModal(goal)}>
                    {t('common.edit')}
                  </button>
                  <button
                    type="button"
                    className="screen-row-action"
                    data-danger="true"
                    onClick={() => {
                      setActiveGoal(goal);
                      setIsDeleteModalOpen(true);
                    }}
                  >
                    {t('common.delete')}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Goal Modal */}
      <Dialog
        isOpen={isGoalModalOpen}
        onClose={() => setIsGoalModalOpen(false)}
        title={activeGoal ? t('goals.edit') : t('goals.create')}
      >
        <form onSubmit={handleSaveGoal} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="goal-title-input"
            label={t('goals.name')}
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
            required
            autoFocus
          />

          <div>
            <label
              htmlFor="goal-desc-input"
              style={{
                display: 'block',
                fontSize: 'var(--font-size-sm)',
                fontWeight: 'var(--font-weight-medium)',
                marginBottom: 'var(--space-1)',
                color: 'var(--color-text-primary)',
              }}
            >
              {t('goals.description')}
            </label>
            <textarea
              id="goal-desc-input"
              value={goalDesc}
              onChange={(e) => setGoalDesc(e.target.value)}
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <Input
              id="goal-category-input"
              label={t('goals.category')}
              value={goalCategory}
              onChange={(e) => setGoalCategory(e.target.value)}
            />

            <Input
              id="goal-target-date"
              type="date"
              label={t('goals.targetDate')}
              value={goalTargetDate}
              onChange={(e) => setGoalTargetDate(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <Select
              id="goal-metric-type"
              label={t('goals.metricType')}
              value={goalMetricType}
              onChange={(e) => setGoalMetricType(e.target.value as GoalMetricType)}
              options={[
                { value: 'NUMERIC', label: t('goals.numeric') },
                { value: 'TASK_AGGREGATE', label: t('goals.taskAggregate') },
                { value: 'HABIT_CONSISTENCY', label: t('goals.habitConsistency') },
              ]}
              disabled={!!activeGoal}
            />

            <Select
              id="goal-status-select"
              label={t('goals.status')}
              value={goalStatus}
              onChange={(e) => setGoalStatus(e.target.value as GoalStatus)}
              options={[
                { value: 'ACTIVE', label: 'Active' },
                { value: 'COMPLETED', label: 'Completed' },
                { value: 'ARCHIVED', label: 'Archived' },
              ]}
            />
          </div>

          {goalMetricType === 'NUMERIC' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 'var(--space-3)', borderTop: '1px solid var(--color-border-subtle)', paddingTop: 'var(--space-3)' }}>
              <Input
                id="goal-initial-val"
                type="number"
                label={t('goals.initialValue')}
                value={goalInitialValue}
                onChange={(e) => setGoalInitialValue(e.target.value)}
              />
              <Input
                id="goal-current-val"
                type="number"
                label={t('goals.currentValue')}
                value={goalCurrentValue}
                onChange={(e) => setGoalCurrentValue(e.target.value)}
              />
              <Input
                id="goal-target-val"
                type="number"
                label={t('goals.targetValue')}
                value={goalTargetValue}
                onChange={(e) => setGoalTargetValue(e.target.value)}
              />
              <Input
                id="goal-unit"
                label={t('goals.unit')}
                placeholder="kg, hrs, books"
                value={goalUnit}
                onChange={(e) => setGoalUnit(e.target.value)}
              />
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsGoalModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add Milestone Modal */}
      <Dialog
        isOpen={isMilestoneModalOpen}
        onClose={() => setIsMilestoneModalOpen(false)}
        title={t('goals.addMilestone')}
      >
        <form onSubmit={handleAddMilestone} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="goal-milestone-title"
            label={t('goals.milestoneTitle')}
            value={milestoneTitle}
            onChange={(e) => setMilestoneTitle(e.target.value)}
            required
            autoFocus
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <Input
              id="goal-milestone-date"
              type="date"
              label={t('goals.targetDate')}
              value={milestoneTargetDate}
              onChange={(e) => setMilestoneTargetDate(e.target.value)}
            />

            <Input
              id="goal-milestone-val"
              type="number"
              label={t('goals.targetValue')}
              value={milestoneTargetValue}
              onChange={(e) => setMilestoneTargetValue(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsMilestoneModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Goal Modal */}
      <Dialog
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={t('goals.deleteConfirmTitle')}
      >
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-6)' }}>
          {t('goals.deleteConfirmDesc')}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
          <Button variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={handleDeleteGoal} isLoading={isSubmitting}>
            {t('common.delete')}
          </Button>
        </div>
      </Dialog>
      </div>
    </div>
  );
}
