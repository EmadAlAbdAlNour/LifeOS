'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatNumber } from '@/lib/i18n/format-duration';
import { keepWordHyphens } from '@/lib/text';
import { enumLabel, HABIT_FREQUENCY_KEYS } from '@/lib/i18n/enums';
import { apiClient } from '@/lib/api';
import type {
  HabitWithScheduleDto,
  HabitType,
  HabitFrequency,
  TimeOfDay,
} from '@lifeos/contracts';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';

export default function HabitsPage() {
  const { t, locale } = useTranslation();
  const { showToast } = useToast();

  const [habits, setHabits] = useState<HabitWithScheduleDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tabs / Filter
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'POSITIVE' | 'UNWANTED'>('ALL');

  // Modals
  const [isHabitModalOpen, setIsHabitModalOpen] = useState(false);
  const [isSlipModalOpen, setIsSlipModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [activeHabit, setActiveHabit] = useState<HabitWithScheduleDto | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Habit Form State
  const [formTitle, setFormTitle] = useState('');
  const [formType, setFormType] = useState<HabitType>('POSITIVE');
  const [formDesiredOutcome, setFormDesiredOutcome] = useState('');
  const [formCues, setFormCues] = useState('');
  const [formConsequences, setFormConsequences] = useState('');
  const [formReplacementHabitId, setFormReplacementHabitId] = useState('');
  const [formFrequency, setFormFrequency] = useState<HabitFrequency>('DAILY');
  const [formTimeOfDay, setFormTimeOfDay] = useState<TimeOfDay>('ANY_TIME');

  // Slip Reflection Form State
  const [slipTrigger, setSlipTrigger] = useState('');
  const [slipEmotion, setSlipEmotion] = useState('');
  const [slipRecovery, setSlipRecovery] = useState('');

  const fetchHabits = useCallback(async () => {
    try {
      const data = await apiClient.habits.list();
      setHabits(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }, [t]);

  useEffect(() => {
    let active = true;

    apiClient.habits
      .list()
      .then((data) => {
        if (!active) return;
        setHabits(data);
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
  }, [t]);

  const openCreateHabitModal = () => {
    setActiveHabit(null);
    setFormTitle('');
    setFormType('POSITIVE');
    setFormDesiredOutcome('');
    setFormCues('');
    setFormConsequences('');
    setFormReplacementHabitId('');
    setFormFrequency('DAILY');
    setFormTimeOfDay('ANY_TIME');
    setIsHabitModalOpen(true);
  };

  const openEditHabitModal = (habit: HabitWithScheduleDto) => {
    setActiveHabit(habit);
    setFormTitle(habit.title);
    setFormType(habit.type);
    setFormDesiredOutcome(habit.desiredOutcome || '');
    setFormCues(habit.cues || '');
    setFormConsequences(habit.consequences || '');
    setFormReplacementHabitId(habit.replacementHabitId || '');
    setFormFrequency(habit.schedule?.frequency || 'DAILY');
    setFormTimeOfDay(habit.schedule?.preferredTimeOfDay || 'ANY_TIME');
    setIsHabitModalOpen(true);
  };

  const openSlipModal = (habit: HabitWithScheduleDto) => {
    setActiveHabit(habit);
    setSlipTrigger('');
    setSlipEmotion('');
    setSlipRecovery('');
    setIsSlipModalOpen(true);
  };

  // Quick positive check-in (< 30s)
  const handlePositiveCheckIn = async (habit: HabitWithScheduleDto) => {
    try {
      await apiClient.habits.records.create({
        habitDefinitionId: habit.id,
        recordType: 'REGULAR_COMPLETION',
      });
      showToast({ type: 'success', title: t('habits.checkInSuccess') });
      fetchHabits();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  // Quick resisted trigger check-in
  const handleResistedTrigger = async (habit: HabitWithScheduleDto) => {
    try {
      await apiClient.habits.records.create({
        habitDefinitionId: habit.id,
        recordType: 'RESISTED_TRIGGER',
      });
      showToast({ type: 'success', title: t('habits.resistedSuccess') });
      fetchHabits();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  // Submit constructive slip reflection (non-punitive)
  const handleSaveSlip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHabit) return;

    setIsSubmitting(true);
    try {
      await apiClient.habits.records.create({
        habitDefinitionId: activeHabit.id,
        recordType: 'SLIP',
        contextNote: slipTrigger.trim() || null,
        emotionalState: slipEmotion.trim() || null,
        recoveryAction: slipRecovery.trim() || null,
      });
      showToast({ type: 'info', title: t('habits.slipLogged') });
      setIsSlipModalOpen(false);
      fetchHabits();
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

  // Save Habit Definition
  const handleSaveHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    setIsSubmitting(true);
    try {
      const scheduleInput = {
        frequency: formFrequency,
        preferredTimeOfDay: formTimeOfDay,
      };

      if (activeHabit) {
        await apiClient.habits.update(activeHabit.id, {
          title: formTitle.trim(),
          desiredOutcome: formType === 'POSITIVE' ? formDesiredOutcome.trim() || null : null,
          cues: formType === 'UNWANTED' ? formCues.trim() || null : null,
          consequences: formType === 'UNWANTED' ? formConsequences.trim() || null : null,
          replacementHabitId: formType === 'UNWANTED' && formReplacementHabitId ? formReplacementHabitId : null,
          schedule: scheduleInput,
        });
        showToast({ type: 'success', title: t('habits.updateSuccess') });
      } else {
        await apiClient.habits.create({
          title: formTitle.trim(),
          type: formType,
          desiredOutcome: formType === 'POSITIVE' ? formDesiredOutcome.trim() || null : null,
          cues: formType === 'UNWANTED' ? formCues.trim() || null : null,
          consequences: formType === 'UNWANTED' ? formConsequences.trim() || null : null,
          replacementHabitId: formType === 'UNWANTED' && formReplacementHabitId ? formReplacementHabitId : null,
          schedule: scheduleInput,
        });
        showToast({ type: 'success', title: t('habits.createSuccess') });
      }

      setIsHabitModalOpen(false);
      fetchHabits();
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

  const handleDeleteHabit = async () => {
    if (!activeHabit) return;

    setIsSubmitting(true);
    try {
      await apiClient.habits.delete(activeHabit.id);
      showToast({ type: 'success', title: t('habits.deleteSuccess') });
      setIsDeleteModalOpen(false);
      setActiveHabit(null);
      fetchHabits();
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

  const positiveHabits = habits.filter((h) => h.type === 'POSITIVE');
  const filteredHabits = habits.filter((h) => {
    if (typeFilter === 'POSITIVE') return h.type === 'POSITIVE';
    if (typeFilter === 'UNWANTED') return h.type === 'UNWANTED';
    return true;
  });

  // The habit that most needs attention today leads: the one not checked in yet
  // with the weakest week behind it. The rest are rows, and the medical notice
  // is a line of small print rather than a banner competing with them.
  const doneToday = (habit: HabitWithScheduleDto): boolean => Boolean(habit.todayRecord);
  const isPositiveHabit = (habit: HabitWithScheduleDto): boolean => habit.type === 'POSITIVE';
  const pendingHabits = filteredHabits.filter((habit) => !doneToday(habit));
  const focusHabit =
    (pendingHabits.length > 0 ? pendingHabits : filteredHabits)
      .slice()
      .sort((a, b) => (a.trends?.consistency7Days ?? 0) - (b.trends?.consistency7Days ?? 0))[0] ?? null;
  const listHabits = focusHabit
    ? filteredHabits.filter((habit) => habit.id !== focusHabit.id)
    : filteredHabits;

  return (
    <div className="receipt-page">
      <div className="receipt-page-inner" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <div className="screen-head">
        <h1 className="screen-title">{t('habits.title')}</h1>
        <button type="button" className="screen-head-action" onClick={openCreateHabitModal}>
          + {t('habits.create')}
        </button>
      </div>

      {/* The type filter is three chips; the counts live in the heading above
          the rows, so a number here cannot drift from what is under it. */}
      <div className="screen-filters">
        {([
          ['ALL', t('habits.allHabits')],
          ['POSITIVE', t('habits.positiveHabits')],
          ['UNWANTED', t('habits.unwantedHabits')],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className="screen-head-action"
            aria-pressed={typeFilter === value}
            onClick={() => setTypeFilter(value)}
            style={{
              flex: '0 0 auto',
              ...(typeFilter === value
                ? { borderColor: 'var(--color-receipt-accent)', color: 'var(--color-receipt-accent)' }
                : {}),
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {focusHabit ? (
        <section className="home-hero" aria-label={t('habits.focusLabel')}>
          <span className="home-hero-label">{t('habits.focusLabel')}</span>
          <span className="home-hero-title">{keepWordHyphens(focusHabit.title)}</span>
          <span className="home-hero-meta">
            <span>{isPositiveHabit(focusHabit) ? t('habits.positive') : t('habits.unwanted')}</span>
            {focusHabit.schedule ? (
              <span>{enumLabel(t, focusHabit.schedule.frequency, HABIT_FREQUENCY_KEYS)}</span>
            ) : null}
            {focusHabit.trends ? (
              <bdi className="receipt-numeric">
                {t('habits.span7')} {formatNumber(focusHabit.trends.consistency7Days, locale)}%
              </bdi>
            ) : null}
            {doneToday(focusHabit) ? <span>{t('habits.doneToday')}</span> : null}
          </span>
          {!isPositiveHabit(focusHabit) &&
          focusHabit.trends?.triggerResiliencePercentage !== undefined ? (
            <ProgressBar
              value={focusHabit.trends.triggerResiliencePercentage}
              label={`${t('habits.triggerResilience')}: ${formatNumber(focusHabit.trends.triggerResiliencePercentage, locale)}%`}
              variant={focusHabit.trends.triggerResiliencePercentage >= 70 ? 'success' : 'warning'}
            />
          ) : null}
          <div className="home-hero-actions" data-stack="true">
            <button
              type="button"
              className="home-hero-primary"
              onClick={() =>
                isPositiveHabit(focusHabit)
                  ? handlePositiveCheckIn(focusHabit)
                  : handleResistedTrigger(focusHabit)
              }
            >
              {isPositiveHabit(focusHabit) ? t('habits.checkIn') : t('habits.resisted')}
            </button>
            {!isPositiveHabit(focusHabit) ? (
              <button type="button" className="home-hero-link" onClick={() => openSlipModal(focusHabit)}>
                {t('habits.logSlip')}
              </button>
            ) : null}
            <button type="button" className="home-hero-link" onClick={() => openEditHabitModal(focusHabit)}>
              {t('common.edit')}
            </button>
          </div>
        </section>
      ) : null}

      {/* Habits Grid */}
      {isLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 'var(--space-6)' }}>
          <Skeleton height="240px" />
          <Skeleton height="240px" />
        </div>
      ) : error ? (
        <EmptyState
          title={t('common.error')}
          description={error}
          action={
            <Button variant="primary" onClick={fetchHabits}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : filteredHabits.length === 0 ? (
        <EmptyState
          title={t('habits.noHabits')}
          action={
            <Button variant="primary" onClick={openCreateHabitModal}>
              + {t('habits.create')}
            </Button>
          }
        />
      ) : listHabits.length === 0 ? null : (
        <div className="screen-section">
          <h2 className="screen-section-title">
            {t('habits.rowsHeading', { count: listHabits.length })}
          </h2>
          <ul className="screen-rows">
            {listHabits.map((habit) => {
              const positive = isPositiveHabit(habit);
              const trends = habit.trends;

              return (
                <li
                  key={habit.id}
                  className="screen-row"
                  data-done={doneToday(habit) ? 'true' : undefined}
                  data-stack="true"
                >
                  <div className="screen-row-main">
                    <span className="screen-row-title">{keepWordHyphens(habit.title)}</span>
                    <span className="screen-row-meta">
                      <span>{positive ? t('habits.positive') : t('habits.unwanted')}</span>
                      {habit.schedule ? (
                        <span>{enumLabel(t, habit.schedule.frequency, HABIT_FREQUENCY_KEYS)}</span>
                      ) : null}
                      {trends ? (
                        <bdi className="receipt-numeric">
                          {t('habits.span7')} {formatNumber(trends.consistency7Days, locale)}%
                        </bdi>
                      ) : null}
                      {trends ? (
                        <bdi className="receipt-numeric">
                          {t('habits.span30')} {formatNumber(trends.consistency30Days, locale)}%
                        </bdi>
                      ) : null}
                      {doneToday(habit) ? <span>{t('habits.doneToday')}</span> : null}
                      {!positive && habit.replacementHabit ? (
                        <span>
                          {t('habits.replacement')}: {habit.replacementHabit.title}
                        </span>
                      ) : null}
                    </span>
                  </div>

                  <div
                    className="screen-row-actions"
                    style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}
                  >
                    <button
                      type="button"
                      className="screen-row-action"
                      onClick={() =>
                        positive ? handlePositiveCheckIn(habit) : handleResistedTrigger(habit)
                      }
                    >
                      {positive ? t('habits.checkIn') : t('habits.resisted')}
                    </button>
                    {!positive ? (
                      <button
                        type="button"
                        className="screen-row-action"
                        onClick={() => openSlipModal(habit)}
                      >
                        {t('habits.logSlip')}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="screen-row-action"
                      onClick={() => openEditHabitModal(habit)}
                    >
                      {t('common.edit')}
                    </button>
                    <button
                      type="button"
                      className="screen-row-action"
                      data-danger="true"
                      onClick={() => {
                        setActiveHabit(habit);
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
        </div>
      )}

      {/* Permanent Medical Disclaimer (FR-HABIT-015). Fine print belongs at the
          foot of the page: it has to be present, it does not have to be the
          first thing read. */}
      <p
        role="region"
        aria-label="Medical Disclaimer"
        style={{
          margin: 0,
          fontSize: 'var(--font-size-xs)',
          lineHeight: 1.6,
          color: 'var(--color-text-tertiary)',
        }}
      >
        {t('habits.medicalDisclaimer')}
      </p>

      {/* Constructive Slip Learning Dialog (FR-HABIT-008 - Zero Shame / No Day 0) */}
      <Dialog
        isOpen={isSlipModalOpen}
        onClose={() => setIsSlipModalOpen(false)}
        title={t('habits.slipTitle')}
      >
        <form onSubmit={handleSaveSlip} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
            Slips are constructive learning events. Life OS does not reset streaks to Day 0. Record what happened to build resilience.
          </p>

          <Input
            id="slip-trigger-input"
            label={t('habits.slipTrigger')}
            placeholder="e.g. Late work deadline, fatigue, environmental cue"
            value={slipTrigger}
            onChange={(e) => setSlipTrigger(e.target.value)}
            required
            autoFocus
          />

          <Input
            id="slip-emotion-input"
            label={t('habits.slipEmotion')}
            placeholder="e.g. Stressed, bored, anxious, overwhelmed"
            value={slipEmotion}
            onChange={(e) => setSlipEmotion(e.target.value)}
          />

          <Input
            id="slip-recovery-input"
            label={t('habits.slipRecovery')}
            placeholder="e.g. 5-minute deep breathing, step outside, drink water"
            value={slipRecovery}
            onChange={(e) => setSlipRecovery(e.target.value)}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsSlipModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Create / Edit Habit Dialog */}
      <Dialog
        isOpen={isHabitModalOpen}
        onClose={() => setIsHabitModalOpen(false)}
        title={activeHabit ? t('habits.edit') : t('habits.create')}
      >
        <form onSubmit={handleSaveHabit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="habit-title-input"
            label={t('habits.name')}
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            required
            autoFocus
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <Select
              id="habit-type-select"
              label={t('habits.type')}
              value={formType}
              onChange={(e) => setFormType(e.target.value as HabitType)}
              options={[
                { value: 'POSITIVE', label: t('habits.positive') },
                { value: 'UNWANTED', label: t('habits.unwanted') },
              ]}
              disabled={!!activeHabit}
            />

            <Select
              id="habit-freq-select"
              label={t('habits.frequency')}
              value={formFrequency}
              onChange={(e) => setFormFrequency(e.target.value as HabitFrequency)}
              options={[
                { value: 'DAILY', label: 'Daily' },
                { value: 'SPECIFIC_DAYS', label: 'Specific Days' },
                { value: 'TARGET_COUNT_PER_WEEK', label: 'Target Count/Week' },
              ]}
            />
          </div>

          <Select
            id="habit-timing-select"
            label={t('habits.preferredTime')}
            value={formTimeOfDay}
            onChange={(e) => setFormTimeOfDay(e.target.value as TimeOfDay)}
            options={[
              { value: 'ANY_TIME', label: 'Any time' },
              { value: 'MORNING', label: 'Morning' },
              { value: 'AFTERNOON', label: 'Afternoon' },
              { value: 'EVENING', label: 'Evening' },
              { value: 'NIGHT', label: 'Night' },
            ]}
          />

          {formType === 'POSITIVE' ? (
            <Input
              id="habit-outcome-input"
              label={t('habits.desiredOutcome')}
              placeholder="e.g. Increased focus, better sleep, mental clarity"
              value={formDesiredOutcome}
              onChange={(e) => setFormDesiredOutcome(e.target.value)}
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <Input
                id="habit-cues-input"
                label={t('habits.cues')}
                placeholder="e.g. Afternoon slump, notifications, boredom"
                value={formCues}
                onChange={(e) => setFormCues(e.target.value)}
              />
              <Input
                id="habit-consequences-input"
                label={t('habits.consequences')}
                placeholder="e.g. Brain fog, lost productive time"
                value={formConsequences}
                onChange={(e) => setFormConsequences(e.target.value)}
              />
              <Select
                id="habit-replacement-select"
                label={t('habits.replacement')}
                value={formReplacementHabitId}
                onChange={(e) => setFormReplacementHabitId(e.target.value)}
                options={[
                  { value: '', label: t('tasks.none') },
                  ...positiveHabits.map((h) => ({ value: h.id, label: h.title })),
                ]}
              />
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsHabitModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Habit Confirmation Dialog */}
      <Dialog
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={t('habits.deleteConfirmTitle')}
      >
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-6)' }}>
          {t('habits.deleteConfirmDesc')}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
          <Button variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={handleDeleteHabit} isLoading={isSubmitting}>
            {t('common.delete')}
          </Button>
        </div>
      </Dialog>
      </div>
    </div>
  );
}
