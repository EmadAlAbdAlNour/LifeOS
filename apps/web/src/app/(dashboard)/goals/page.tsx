'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { enumLabel, GOAL_STATUS_KEYS, GOAL_VELOCITY_KEYS } from '@/lib/i18n/enums';
import { apiClient } from '@/lib/api';
import { keepWordHyphens } from '@/lib/text';
import { formatNumber, formatPercent } from '@/lib/i18n/format-duration';
import type { GoalDto, GoalStatus, GoalMetricType } from '@lifeos/contracts';
import { calculateNumericGoalProgress } from '@lifeos/contracts';
import {
  Button,
  Card,
  Check,
  EmptyLine,
  EmptyState,
  Field,
  FocusCard,
  List,
  Page,
  PageHead,
  Ring,
  Row,
  FilterChip,
  SelectInput,
  Sheet,
  TextArea,
  TextInput,
} from '@/components/design';
import { Target } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { useRouter } from 'next/navigation';
import { EntityPicker } from '@/components/connected/entity-picker';
import { AreaFilterChips, ContextMeta } from '@/components/connected/shared';
import { connectedApi, type GoalX } from '@/lib/connected';

export default function GoalsPage() {
  const router = useRouter();
  const quickAddHandled = useRef(false);
  const editHandled = useRef(false);
  const { t, locale } = useTranslation();
  const { showToast } = useToast();

  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [metricFilter, setMetricFilter] = useState<string>('ALL');
  const [areaFilter, setAreaFilter] = useState('');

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
  const [goalAreaId, setGoalAreaId] = useState('');

  // Milestone Form
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneTargetDate, setMilestoneTargetDate] = useState('');
  const [milestoneTargetValue, setMilestoneTargetValue] = useState('');

  const fetchGoals = useCallback(async () => {
    try {
      const filter: Record<string, string | number | boolean | undefined> = {};
      if (statusFilter !== 'ALL') filter.status = statusFilter;
      if (metricFilter !== 'ALL') filter.metricType = metricFilter;
    if (areaFilter) filter.areaId = areaFilter;
      if (areaFilter) filter.areaId = areaFilter;

      const data = await apiClient.goals.list(filter);
      setGoals(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }, [statusFilter, metricFilter, areaFilter, t]);

  useEffect(() => {
    let active = true;
    const filter: Record<string, string | number | boolean | undefined> = {};
    if (statusFilter !== 'ALL') filter.status = statusFilter;
    if (metricFilter !== 'ALL') filter.metricType = metricFilter;
    if (areaFilter) filter.areaId = areaFilter;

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
  }, [statusFilter, metricFilter, areaFilter, t]);

  const openCreateGoalModal = useCallback(() => {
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
    setGoalAreaId('');
    setIsGoalModalOpen(true);
  }, []);
  useEffect(() => {
    if (typeof window === 'undefined' || isLoading) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('quickAdd') !== 'goal') {
      quickAddHandled.current = false;
      return;
    }
    if (quickAddHandled.current) return;
    quickAddHandled.current = true;
    openCreateGoalModal();
    url.searchParams.delete('quickAdd');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [isLoading, openCreateGoalModal]);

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
    setGoalAreaId((goal as GoalX).areaId || '');
    setIsGoalModalOpen(true);
  };

  // Opening the sheet named by ?edit= is this effect's job: one open per
  // deep link, guarded by editHandled.
  useEffect(() => {
    if (typeof window === 'undefined' || isLoading || editHandled.current) return;
    const url = new URL(window.location.href);
    const editId = url.searchParams.get('edit');
    if (!editId) return;
    const found = goals.find((row) => row.id === editId);
    if (!found) return;
    editHandled.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deep-link sheet open, guarded above
    openEditGoalModal(found);
    url.searchParams.delete('edit');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [isLoading, goals]);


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
          areaId: goalAreaId || null,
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
          areaId: goalAreaId || null,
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
  // Where a figure would be and there is nothing to measure.
  const DASH = '—';

  const reachable = goals
    .filter((goal) => goal.status === 'ACTIVE')
    .filter((goal) => progressOf(goal) < 100)
    .sort((a, b) => progressOf(b) - progressOf(a));
  const focusGoal = reachable[0] ?? goals.filter((goal) => goal.status === 'ACTIVE')[0] ?? null;
  const listGoals = goals.filter((goal) => goal.id !== focusGoal?.id);
  const fractionOf = (goal: GoalDto): string | null =>
    goal.metricType === 'NUMERIC' && goal.targetValue !== null && goal.targetValue !== undefined
      // Isolated as one left-to-right run: without it the «%» that belongs to
      // the target jumps to the start of the line in Arabic and the fraction
      // reads backwards.
      ? `\u2066${formatNumber(goal.currentValue ?? 0, locale, { grouping: true })} / ${formatNumber(goal.targetValue, locale, { grouping: true })}${goal.unit ? ` ${goal.unit}` : ''}\u2069`.trim()
      : null;

  return (
    <Page>
      <PageHead
        title={t('goals.title')}
        subtitle={t('goals.subtitle')}
        icon={<Target size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="purple"
      >
        <Button tone="purple" onClick={openCreateGoalModal}>+ {t('goals.create')}</Button>
      </PageHead>

      {/* One filter pattern on every list: a row of chips, the same control the
          tasks and habits screens use. */}
      <div className="ui-page-tools">
        <span className="ui-tools-label">{t('goals.filterByStatus') || 'Status'}</span>
        {(
          [
            ['ALL', t('goals.allStatuses')],
            ['ACTIVE', enumLabel(t, 'ACTIVE', GOAL_STATUS_KEYS)],
            ['COMPLETED', enumLabel(t, 'COMPLETED', GOAL_STATUS_KEYS)],
            ['ARCHIVED', enumLabel(t, 'ARCHIVED', GOAL_STATUS_KEYS)],
          ] as const
        ).map(([value, label]) => (
          <FilterChip key={value} active={statusFilter === value} onClick={() => setStatusFilter(value)}>
            {label}
          </FilterChip>
        ))}
        <span className="ui-tools-label">{t('goals.filterByMetricType') || 'Metric'}</span>
        {(
          [
            ['ALL', t('goals.allMetricTypes')],
            ['NUMERIC', t('goals.numeric')],
            ['TASK_AGGREGATE', t('goals.taskAggregate')],
            ['HABIT_CONSISTENCY', t('goals.habitConsistency')],
          ] as const
        ).map(([value, label]) => (
          <FilterChip key={value} active={metricFilter === value} onClick={() => setMetricFilter(value)}>
            {label}
          </FilterChip>
        ))}
      </div>

      <AreaFilterChips value={areaFilter} onChange={setAreaFilter} />

      {focusGoal ? (
        <FocusCard
          label={t('goals.focusLabel')}
          title={keepWordHyphens(focusGoal.title)}
          meta={
            <>
              <span>{enumLabel(t, focusGoal.status, GOAL_STATUS_KEYS)}</span>
              {focusGoal.velocityStatus ? (
                <span>{enumLabel(t, focusGoal.velocityStatus, GOAL_VELOCITY_KEYS)}</span>
              ) : null}
              {fractionOf(focusGoal) ? <span>{fractionOf(focusGoal)}</span> : null}
              {focusGoal.targetDate ? <span>{formatDate(focusGoal.targetDate, locale)}</span> : null}
            </>
          }
          onOpen={() => router.push(`/goals/${focusGoal.id}`)}
          actions={
            <>
              <Button tone="purple" onClick={() => openEditGoalModal(focusGoal)}>{t('goals.updateProgress')}</Button>
            </>
          }
        >
          <div className="ui-metric ui-metric--ring">
            <Ring
              value={progressOf(focusGoal)}
              size={68}
              stroke={7}
              color="var(--home-ring-goals)"
            >
              <span className="ui-ring-mid">
                {focusGoal.measurable === false ? DASH : formatPercent(progressOf(focusGoal), locale)}
              </span>
            </Ring>
          </div>
        </FocusCard>
      ) : null}

      {/* The card holds the rest of the list. When the focused goal is the only
          one there is no list, so there is no card and no remark about it. */}
      {isLoading || error || goals.length === 0 || listGoals.length > 0 ? (
      <Card>
        {isLoading ? (
          <EmptyLine>{t('common.loading')}</EmptyLine>
        ) : error ? (
          <EmptyState
            title={t('common.error')}
            description={error}
            action={<Button onClick={fetchGoals}>{t('common.retry')}</Button>}
          />
        ) : goals.length === 0 ? (
          <EmptyState
            title={t('goals.emptyTitle')}
            description={t('goals.emptyDescription')}
            action={
              <Button tone="purple" onClick={openCreateGoalModal}>
                + {t('goals.create')}
              </Button>
            }
          />
        ) : (
          <List>
            {listGoals.map((goal) => {
              const progress = progressOf(goal);
              const fraction = fractionOf(goal);
              const milestones = goal.milestones ?? [];

              return (
                <Row
                  key={goal.id}
                  title={keepWordHyphens(goal.title)}
                  meta={
                    <>
                      <ContextMeta area={(goal as GoalX).area} />
                      <span>{enumLabel(t, goal.status, GOAL_STATUS_KEYS)}</span>
                      {goal.velocityStatus ? (
                        <span>{enumLabel(t, goal.velocityStatus, GOAL_VELOCITY_KEYS)}</span>
                      ) : null}
                      {fraction ? <span>{fraction}</span> : null}
                      {goal.targetDate ? <span>{formatDate(goal.targetDate, locale)}</span> : null}
                      {/* The ring on the side already carries the percentage;
                          printing it again in the meta line made the same
                          figure appear twice in one row. */}
                      {milestones.length > 0 ? (
                        <span className="ui-checklist">
                          {milestones.map((milestone) => (
                            <span key={milestone.id} className="ui-checklist-item">
                              <Check
                                checked={milestone.isCompleted}
                                label={milestone.title}
                                onChange={() =>
                                  void connectedApi.goalMilestone
                                    .update(goal.id, milestone.id, { isCompleted: !milestone.isCompleted })
                                    .then(fetchGoals)
                                    .catch(() => undefined)
                                }
                              />
                              <span dir="auto" className={milestone.isCompleted ? 'ui-row-title--done' : undefined}>
                                {milestone.title}
                              </span>
                            </span>
                          ))}
                        </span>
                      ) : null}
                    </>
                  }
                  side={
                    <Ring
                      value={goal.measurable === false ? 0 : progress}
                      size={44}
                      stroke={5}
                      color="var(--home-ring-goals)"
                    >
                      <span className="ui-ring-mini">
                        {goal.measurable === false ? DASH : formatPercent(progress, locale)}
                      </span>
                    </Ring>
                  }
                  onOpen={() => router.push(`/goals/${goal.id}`)}
                />
              );
            })}
          </List>
        )}
      </Card>
      ) : null}

      {/* Goal Modal */}
      <Sheet
        open={isGoalModalOpen}
        onClose={() => setIsGoalModalOpen(false)}
        title={activeGoal ? t('goals.edit') : t('goals.create')}
        footer={
          <div className="ui-sheet-actions ui-sheet-actions--split">
            {activeGoal ? (
              <span className="ui-sheet-actions-start">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setIsGoalModalOpen(false);
                    openAddMilestoneModal(activeGoal);
                  }}
                >
                  + {t('goals.addMilestone')}
                </Button>
                <Button
                  variant="ghost"
                  className="ui-button--danger"
                  onClick={() => {
                    setIsGoalModalOpen(false);
                    setIsDeleteModalOpen(true);
                  }}
                >
                  {t('common.delete')}
                </Button>
              </span>
            ) : (
              <span />
            )}
            <span className="ui-sheet-actions-end">
              <Button variant="ghost" onClick={() => setIsGoalModalOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button form="goal-sheet-form" type="submit" tone="purple" disabled={isSubmitting}>
                {t('common.save')}
              </Button>
            </span>
          </div>
        }
      >
        <form id="goal-sheet-form" onSubmit={handleSaveGoal} className="ui-form">
          <Field label={t('goals.name')} htmlFor="goal-title-input">
            <TextInput
              id="goal-title-input"
              value={goalTitle}
              onChange={(event) => setGoalTitle(event.target.value)}
              required
              autoFocus
            />
          </Field>

          <Field label={t('goals.description')} htmlFor="goal-desc-input">
            <TextArea
              id="goal-desc-input"
              value={goalDesc}
              onChange={(event) => setGoalDesc(event.target.value)}
              rows={3}
            />
          </Field>

          <div className="ui-form-grid">
            <Field label={t('goals.category')} htmlFor="goal-category-input">
              <TextInput
                id="goal-category-input"
                value={goalCategory}
                onChange={(event) => setGoalCategory(event.target.value)}
              />
            </Field>

            <Field label={t('goals.targetDate')} htmlFor="goal-target-date">
              <TextInput
                id="goal-target-date"
                type="date"
                value={goalTargetDate}
                onChange={(event) => setGoalTargetDate(event.target.value)}
              />
            </Field>
          </div>

          <Field label={t('connected.area.label')}>
            <EntityPicker
              type="area"
              value={goalAreaId || null}
              label={t('connected.area.label')}
              onChange={(id) => setGoalAreaId(id ?? '')}
            />
          </Field>

          <div className="ui-form-grid">
            <Field label={t('goals.metricType')} htmlFor="goal-metric-type">
              <SelectInput
                id="goal-metric-type"
                value={goalMetricType}
                onChange={(event) => setGoalMetricType(event.target.value as GoalMetricType)}
                options={[
                  { value: 'NUMERIC', label: t('goals.numeric') },
                  { value: 'TASK_AGGREGATE', label: t('goals.taskAggregate') },
                  { value: 'HABIT_CONSISTENCY', label: t('goals.habitConsistency') },
                ]}
                disabled={Boolean(activeGoal)}
              />
            </Field>

            <Field label={t('goals.status')} htmlFor="goal-status-select">
              <SelectInput
                id="goal-status-select"
                value={goalStatus}
                onChange={(event) => setGoalStatus(event.target.value as GoalStatus)}
                options={[
                  { value: 'ACTIVE', label: enumLabel(t, 'ACTIVE', GOAL_STATUS_KEYS) },
                  { value: 'COMPLETED', label: enumLabel(t, 'COMPLETED', GOAL_STATUS_KEYS) },
                  { value: 'ARCHIVED', label: enumLabel(t, 'ARCHIVED', GOAL_STATUS_KEYS) },
                ]}
              />
            </Field>
          </div>

          {goalMetricType === 'NUMERIC' ? (
            <div className="ui-sheet-divider">
              <div className="ui-form-grid">
                <Field label={t('goals.initialValue')} htmlFor="goal-initial-val">
                  <TextInput
                    id="goal-initial-val"
                    type="number"
                    value={goalInitialValue}
                    onChange={(event) => setGoalInitialValue(event.target.value)}
                  />
                </Field>
                <Field label={t('goals.currentValue')} htmlFor="goal-current-val">
                  <TextInput
                    id="goal-current-val"
                    type="number"
                    value={goalCurrentValue}
                    onChange={(event) => setGoalCurrentValue(event.target.value)}
                  />
                </Field>
                <Field label={t('goals.targetValue')} htmlFor="goal-target-val">
                  <TextInput
                    id="goal-target-val"
                    type="number"
                    value={goalTargetValue}
                    onChange={(event) => setGoalTargetValue(event.target.value)}
                  />
                </Field>
                <Field label={t('goals.unit')} htmlFor="goal-unit">
                  <TextInput
                    id="goal-unit"
                    placeholder={t('goals.unitHint')}
                    value={goalUnit}
                    onChange={(event) => setGoalUnit(event.target.value)}
                  />
                </Field>
              </div>
            </div>
          ) : null}

        </form>
      </Sheet>

      {/* Add Milestone Modal */}
      <Sheet
        open={isMilestoneModalOpen}
        onClose={() => setIsMilestoneModalOpen(false)}
        title={t('goals.addMilestone')}
      >
        <form onSubmit={handleAddMilestone} className="ui-form">
          <Field label={t('goals.milestoneTitle')} htmlFor="goal-milestone-title">
            <TextInput
              id="goal-milestone-title"
              value={milestoneTitle}
              onChange={(event) => setMilestoneTitle(event.target.value)}
              required
              autoFocus
            />
          </Field>

          <div className="ui-form-grid">
            <Field label={t('goals.targetDate')} htmlFor="goal-milestone-date">
              <TextInput
                id="goal-milestone-date"
                type="date"
                value={milestoneTargetDate}
                onChange={(event) => setMilestoneTargetDate(event.target.value)}
              />
            </Field>

            <Field label={t('goals.targetValue')} htmlFor="goal-milestone-val">
              <TextInput
                id="goal-milestone-val"
                type="number"
                value={milestoneTargetValue}
                onChange={(event) => setMilestoneTargetValue(event.target.value)}
              />
            </Field>
          </div>

          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={() => setIsMilestoneModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" tone="purple" disabled={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Sheet>

      {/* Delete Goal Modal */}
      <Sheet
        open={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={t('goals.deleteConfirmTitle')}
      >
        <p className="ui-empty-desc">{t('goals.deleteConfirmDesc')}</p>
        <div className="ui-sheet-actions">
          <Button variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleDeleteGoal} disabled={isSubmitting}>
            {t('common.delete')}
          </Button>
        </div>
      </Sheet>
    </Page>
  );
}
