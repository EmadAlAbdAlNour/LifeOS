'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatPercent } from '@/lib/i18n/format-duration';
import { keepWordHyphens } from '@/lib/text';
import { enumLabel, HABIT_FREQUENCY_KEYS } from '@/lib/i18n/enums';
import { apiClient } from '@/lib/api';
import type {
  HabitWithScheduleDto,
  HabitType,
  HabitFrequency,
  TimeOfDay,
} from '@lifeos/contracts';
import {
  Button,
  Card,
  CardHead,
  CardTitle,
  Check,
  EmptyLine,
  EmptyState,
  Field,
  FilterChip,
  FocusCard,
  List,
  Page,
  PageHead,
  Ring,
  Row,
  RowAction,
  SelectInput,
  Sheet,
  TextInput,
} from '@/components/design';
import { Flame } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { useRouter } from 'next/navigation';
import { EntityPicker } from '@/components/connected/entity-picker';
import { AreaFilterChips, ContextMeta } from '@/components/connected/shared';
import type { HabitX } from '@/lib/connected';

export default function HabitsPage() {
  const router = useRouter();
  const editHandled = useRef(false);
  const { t, locale } = useTranslation();
  const { showToast } = useToast();

  const [habits, setHabits] = useState<HabitWithScheduleDto[]>([]);
  const quickCheckInHandled = useRef(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tabs / Filter
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'POSITIVE' | 'UNWANTED'>('ALL');
  const [areaFilter, setAreaFilter] = useState('');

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
  const [formGoalId, setFormGoalId] = useState('');
  const [formAreaId, setFormAreaId] = useState('');

  // Slip Reflection Form State
  const [slipTrigger, setSlipTrigger] = useState('');
  const [slipEmotion, setSlipEmotion] = useState('');
  const [slipRecovery, setSlipRecovery] = useState('');

  const fetchHabits = useCallback(async () => {
    try {
      const data = await apiClient.habits.list(areaFilter ? { areaId: areaFilter as never } : undefined);
      setHabits(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }, [t, areaFilter]);

  useEffect(() => {
    let active = true;

    apiClient.habits
      .list(areaFilter ? { areaId: areaFilter as never } : undefined)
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
  }, [t, areaFilter]);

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
    setFormGoalId('');
    setFormAreaId('');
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
    setFormGoalId((habit as HabitX).goalId || '');
    setFormAreaId((habit as HabitX).areaId || '');
    setIsHabitModalOpen(true);
  };

  // Opening the sheet named by ?edit= is this effect's job: one open per
  // deep link, guarded by editHandled.
  useEffect(() => {
    if (typeof window === 'undefined' || isLoading || editHandled.current) return;
    const url = new URL(window.location.href);
    const editId = url.searchParams.get('edit');
    if (!editId) return;
    const found = habits.find((row) => row.id === editId);
    if (!found) return;
    editHandled.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deep-link sheet open, guarded above
    openEditHabitModal(found);
    url.searchParams.delete('edit');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [isLoading, habits]);


  const openSlipModal = (habit: HabitWithScheduleDto) => {
    setActiveHabit(habit);
    setSlipTrigger('');
    setSlipEmotion('');
    setSlipRecovery('');
    setIsSlipModalOpen(true);
  };

  // Quick positive check-in (< 30s)
  const handlePositiveCheckIn = useCallback(async (habit: HabitWithScheduleDto) => {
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
  }, [fetchHabits, showToast, t]);

  // Match the mobile quick action: record the first pending positive habit,
  // never an unwanted habit (which requires an explicit resisted-trigger action).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('quickCheckIn') !== '1') {
      quickCheckInHandled.current = false;
      return;
    }
    if (isLoading || quickCheckInHandled.current) return;
    quickCheckInHandled.current = true;
    const target = habits.find((habit) => !habit.todayRecord && habit.type === 'POSITIVE');
    if (target) {
      // Defer the async action out of the effect body; the handler updates UI state.
      void Promise.resolve().then(() => handlePositiveCheckIn(target));
    }
    url.searchParams.delete('quickCheckIn');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [isLoading, habits, handlePositiveCheckIn]);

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
          goalId: formGoalId || null,
          areaId: formAreaId || null,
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
          goalId: formGoalId || null,
          areaId: formAreaId || null,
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
    <Page>
      <PageHead
        title={t('habits.title')}
        subtitle={t('habits.subtitle')}
        icon={<Flame size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="success"
      >
        <Button tone="success" onClick={openCreateHabitModal}>+ {t('habits.create')}</Button>
      </PageHead>

      {/* The type filter is three chips; the counts live in the heading above
          the rows, so a number here cannot drift from what is under it. */}
      <div className="ui-page-tools">
        {(
          [
            ['ALL', t('habits.allHabits')],
            ['POSITIVE', t('habits.positiveHabits')],
            ['UNWANTED', t('habits.unwantedHabits')],
          ] as const
        ).map(([value, label]) => (
          <FilterChip key={value} active={typeFilter === value} onClick={() => setTypeFilter(value)}>
            {label}
          </FilterChip>
        ))}
      </div>

      <AreaFilterChips value={areaFilter} onChange={setAreaFilter} />

      {focusHabit ? (
        <FocusCard
          label={t('habits.focusLabel')}
          title={keepWordHyphens(focusHabit.title)}
          meta={
            <>
              <span>{isPositiveHabit(focusHabit) ? t('habits.positive') : t('habits.unwanted')}</span>
              {focusHabit.schedule ? (
                <span>{enumLabel(t, focusHabit.schedule.frequency, HABIT_FREQUENCY_KEYS)}</span>
              ) : null}
              {/* For an unwanted habit the seven-day consistency counts how
                  often it was performed, which is the opposite of the goal,
                  while the ring beside it counts how often the urge was
                  resisted. The two numbers argued with each other on one
                  line, so an unwanted habit shows only the resistance. */}
              {focusHabit.trends && isPositiveHabit(focusHabit) ? (
                <span>
                  {t('habits.span7')} {formatPercent(focusHabit.trends.consistency7Days, locale)}
                </span>
              ) : null}
              {doneToday(focusHabit) ? <span>{t('habits.doneToday')}</span> : null}
            </>
          }
          onOpen={() => router.push(`/habits/${focusHabit.id}`)}
          actions={
            <>
              <Button
                tone="success"
                onClick={() =>
                  isPositiveHabit(focusHabit)
                    ? handlePositiveCheckIn(focusHabit)
                    : handleResistedTrigger(focusHabit)
                }
              >
                {isPositiveHabit(focusHabit) ? t('habits.checkIn') : t('habits.resisted')}
              </Button>
              {!isPositiveHabit(focusHabit) ? (
                <RowAction onClick={() => openSlipModal(focusHabit)}>{t('habits.logSlip')}</RowAction>
              ) : null}
              <RowAction onClick={() => openEditHabitModal(focusHabit)}>{t('common.edit')}</RowAction>
            </>
          }
        >
          {!isPositiveHabit(focusHabit) &&
          focusHabit.trends?.triggerResiliencePercentage !== undefined ? (
            <>
              <span className="ui-row-meta">
                {t('habits.triggerResilience')}
              </span>
              <div className="ui-metric ui-metric--ring">
                <Ring
                  value={focusHabit.trends.triggerResiliencePercentage}
                  size={68}
                  stroke={7}
                  color="var(--home-ring-green)"
                >
                  <span className="ui-ring-mid">
                    {formatPercent(focusHabit.trends.triggerResiliencePercentage, locale)}
                  </span>
                </Ring>
              </div>
            </>
          ) : null}
        </FocusCard>
      ) : null}

      {!isLoading && !error && filteredHabits.length > 0 && listHabits.length === 0 ? null : (
      <Card>
        {isLoading ? (
          <EmptyLine>{t('common.loading')}</EmptyLine>
        ) : error ? (
          <EmptyState
            title={t('common.error')}
            description={error}
            action={<Button onClick={fetchHabits}>{t('common.retry')}</Button>}
          />
        ) : filteredHabits.length === 0 ? (
          <EmptyState
            title={t('habits.noHabits')}
            action={<Button tone="success" onClick={openCreateHabitModal}>+ {t('habits.create')}</Button>}
          />
        ) : (
          <>
            <CardHead>
              <CardTitle icon={<Flame size={17} strokeWidth={1.9} aria-hidden="true" />} tone="success">{t('habits.rowsHeading', { count: listHabits.length })}</CardTitle>
            </CardHead>
            <List>
              {listHabits.map((habit) => {
                const positive = isPositiveHabit(habit);
                const trends = habit.trends;

                return (
                  <Row
                    key={habit.id}
                    title={keepWordHyphens(habit.title)}
                    done={doneToday(habit)}
                    meta={
                      <>
                        <span>{positive ? t('habits.positive') : t('habits.unwanted')}</span>
                        <ContextMeta goalName={(habit as HabitX).goal?.title ?? null} area={(habit as HabitX).area} />
                        {habit.schedule ? (
                          <span>{enumLabel(t, habit.schedule.frequency, HABIT_FREQUENCY_KEYS)}</span>
                        ) : null}
                        {trends ? (
                          <span>
                            {t('habits.span7')} {formatPercent(trends.consistency7Days, locale)}
                          </span>
                        ) : null}
                        {/* The 30-day rate is the least immediate of the four
                            facts and it is what pushes the line onto a second
                            row at phone width; it stays on the wider screen. */}
                        {trends ? (
                          <span className="ui-meta-wide">
                            {t('habits.span30')} {formatPercent(trends.consistency30Days, locale)}
                          </span>
                        ) : null}
                        {doneToday(habit) ? <span>{t('habits.doneToday')}</span> : null}
                        {!positive && habit.replacementHabit ? (
                          <span>
                            {t('habits.replacement')}: {habit.replacementHabit.title}
                          </span>
                        ) : null}
                      </>
                    }
                    check={
                      <Check
                        checked={doneToday(habit)}
                        label={positive ? t('habits.checkIn') : t('habits.resisted')}
                        onChange={() =>
                          positive ? handlePositiveCheckIn(habit) : handleResistedTrigger(habit)
                        }
                      />
                    }
                    onOpen={() => router.push(`/habits/${habit.id}`)}
                  />
                );
              })}
            </List>
          </>
        )}
      </Card>
      )}

      {/* Permanent Medical Disclaimer (FR-HABIT-015). Fine print belongs at the
          foot of the page: it has to be present, it does not have to be the
          first thing read. */}
      <p className="ui-disclaimer" role="region" aria-label="Medical Disclaimer">
        {t('habits.medicalDisclaimer')}
      </p>

      {/* Constructive Slip Learning Dialog (FR-HABIT-008 - Zero Shame / No Day 0) */}
      <Sheet
        open={isSlipModalOpen}
        onClose={() => setIsSlipModalOpen(false)}
        title={t('habits.slipTitle')}
        footer={
          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={() => setIsSlipModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button form="slip-sheet-form" type="submit" tone="success" disabled={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <form id="slip-sheet-form" onSubmit={handleSaveSlip} className="ui-form">
          <p className="ui-empty-desc" style={{ textAlign: 'start' }}>
            {t('habits.slipIntro')}
          </p>

          <Field label={t('habits.slipTrigger')} htmlFor="slip-trigger-input">
            <TextInput
              id="slip-trigger-input"
              placeholder={t('habits.slipTriggerHint')}
              value={slipTrigger}
              onChange={(event) => setSlipTrigger(event.target.value)}
              required
              autoFocus
            />
          </Field>

          <Field label={t('habits.slipEmotion')} htmlFor="slip-emotion-input">
            <TextInput
              id="slip-emotion-input"
              placeholder={t('habits.slipEmotionHint')}
              value={slipEmotion}
              onChange={(event) => setSlipEmotion(event.target.value)}
            />
          </Field>

          <Field label={t('habits.slipRecovery')} htmlFor="slip-recovery-input">
            <TextInput
              id="slip-recovery-input"
              placeholder={t('habits.slipRecoveryHint')}
              value={slipRecovery}
              onChange={(event) => setSlipRecovery(event.target.value)}
            />
          </Field>

        </form>
      </Sheet>

      {/* Create / Edit Habit Dialog */}
      <Sheet
        open={isHabitModalOpen}
        onClose={() => setIsHabitModalOpen(false)}
        title={activeHabit ? t('habits.edit') : t('habits.create')}
        footer={
          <div className="ui-sheet-actions ui-sheet-actions--split">
            {activeHabit ? (
              <span className="ui-sheet-actions-start">
                {!isPositiveHabit(activeHabit) ? (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setIsHabitModalOpen(false);
                      openSlipModal(activeHabit);
                    }}
                  >
                    {t('habits.logSlip')}
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  className="ui-button--danger"
                  onClick={() => {
                    setIsHabitModalOpen(false);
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
              <Button variant="ghost" onClick={() => setIsHabitModalOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button form="habit-sheet-form" type="submit" tone="success" disabled={isSubmitting}>
                {t('common.save')}
              </Button>
            </span>
          </div>
        }
      >
        <form id="habit-sheet-form" onSubmit={handleSaveHabit} className="ui-form">
          <Field label={t('habits.name')} htmlFor="habit-title-input">
            <TextInput
              id="habit-title-input"
              value={formTitle}
              onChange={(event) => setFormTitle(event.target.value)}
              required
              autoFocus
            />
          </Field>

          <div className="ui-form-grid">
            <Field label={t('habits.type')} htmlFor="habit-type-select">
              <SelectInput
                id="habit-type-select"
                value={formType}
                onChange={(event) => setFormType(event.target.value as HabitType)}
                options={[
                  { value: 'POSITIVE', label: t('habits.positive') },
                  { value: 'UNWANTED', label: t('habits.unwanted') },
                ]}
                disabled={Boolean(activeHabit)}
              />
            </Field>

            <Field label={t('habits.frequency')} htmlFor="habit-freq-select">
              <SelectInput
                id="habit-freq-select"
                value={formFrequency}
                onChange={(event) => setFormFrequency(event.target.value as HabitFrequency)}
                options={[
                  { value: 'DAILY', label: t('habits.freqDaily') },
                  { value: 'SPECIFIC_DAYS', label: t('habits.freqSpecificDays') },
                  { value: 'TARGET_COUNT_PER_WEEK', label: t('habits.freqTargetCount') },
                ]}
              />
            </Field>
          </div>

          <Field label={t('habits.preferredTime')} htmlFor="habit-timing-select">
            <SelectInput
              id="habit-timing-select"
              value={formTimeOfDay}
              onChange={(event) => setFormTimeOfDay(event.target.value as TimeOfDay)}
              options={[
                { value: 'ANY_TIME', label: t('habits.timeAnyTime') },
                { value: 'MORNING', label: t('habits.timeMorning') },
                { value: 'AFTERNOON', label: t('habits.timeAfternoon') },
                { value: 'EVENING', label: t('habits.timeEvening') },
                { value: 'NIGHT', label: t('habits.timeNight') },
              ]}
            />
          </Field>

          {formType === 'POSITIVE' ? (
            <Field label={t('habits.desiredOutcome')} htmlFor="habit-outcome-input">
              <TextInput
                id="habit-outcome-input"
                placeholder={t('habits.desiredOutcomeHint')}
                value={formDesiredOutcome}
                onChange={(event) => setFormDesiredOutcome(event.target.value)}
              />
            </Field>
          ) : (
            <>
              <Field label={t('habits.cues')} htmlFor="habit-cues-input">
                <TextInput
                  id="habit-cues-input"
                  placeholder={t('habits.cuesHint')}
                  value={formCues}
                  onChange={(event) => setFormCues(event.target.value)}
                />
              </Field>
              <Field label={t('habits.consequences')} htmlFor="habit-consequences-input">
                <TextInput
                  id="habit-consequences-input"
                  placeholder={t('habits.consequencesHint')}
                  value={formConsequences}
                  onChange={(event) => setFormConsequences(event.target.value)}
                />
              </Field>
              <Field label={t('habits.replacement')}>
                <EntityPicker
                  type="habit"
                  value={formReplacementHabitId || null}
                  valueLabel={positiveHabits.find((habit) => habit.id === formReplacementHabitId)?.title ?? null}
                  label={t('habits.replacement')}
                  excludeId={activeHabit?.id}
                  onChange={(id) => setFormReplacementHabitId(id ?? '')}
                />
              </Field>
            </>
          )}

          <div className="ui-form-grid">
            <Field label={t('connected.detail.goal')}>
              <EntityPicker
                type="goal"
                value={formGoalId || null}
                label={t('connected.detail.goal')}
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
          </div>
        </form>
      </Sheet>

      {/* Delete Habit Confirmation Dialog */}
      <Sheet
        open={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={t('habits.deleteConfirmTitle')}
      >
        <p className="ui-empty-desc">{t('habits.deleteConfirmDesc')}</p>
        <div className="ui-sheet-actions">
          <Button variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleDeleteHabit} disabled={isSubmitting}>
            {t('common.delete')}
          </Button>
        </div>
      </Sheet>
    </Page>
  );
}
