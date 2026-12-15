'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatNumber } from '@/lib/i18n/format-duration';
import { enumLabel, HABIT_FREQUENCY_KEYS, TIME_OF_DAY_KEYS } from '@/lib/i18n/enums';
import { apiClient } from '@/lib/api';
import type {
  HabitWithScheduleDto,
  HabitType,
  HabitFrequency,
  TimeOfDay,
} from '@lifeos/contracts';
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
import { Target, Zap, Repeat, Check, Shield, FileEdit } from 'lucide-react';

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

  return (
    <div className="receipt-page">
      <div className="receipt-page-inner" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Permanent Bilingual Medical Disclaimer Banner (FR-HABIT-015) */}
      <div
        role="region"
        aria-label="Medical Disclaimer"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 'var(--space-3)',
          padding: 'var(--space-4)',
          backgroundColor: 'rgba(10, 132, 255, 0.08)',
          border: '1px solid rgba(10, 132, 255, 0.25)',
          borderRadius: 'var(--radius-lg)',
          color: 'var(--color-text-primary)',
        }}
      >
        <span style={{ fontSize: '1.25rem', lineHeight: 1 }} aria-hidden="true">
          ℹ️
        </span>
        <div style={{ fontSize: 'var(--font-size-xs)', lineHeight: 1.5 }}>
          <strong>Medical Disclaimer: </strong>
          {t('habits.medicalDisclaimer')}
        </div>
      </div>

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
            {t('habits.title')}
          </h1>
          <p
            style={{
              fontSize: 'var(--font-size-sm)',
              color: 'var(--color-text-secondary)',
              marginTop: 'var(--space-1)',
            }}
          >
            {t('habits.subtitle')}
          </p>
        </div>

        <Button variant="primary" onClick={openCreateHabitModal}>
          + {t('habits.create')}
        </Button>
      </div>

      {/* Filter Tabs */}
      <Card className="filter-row">
        <CardContent
          style={{
            display: 'flex',
            gap: 'var(--space-2)',
            padding: 'var(--space-3) 0',
            flexWrap: 'wrap',
          }}
        >
          <Button
            variant={typeFilter === 'ALL' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setTypeFilter('ALL')}
          >
            {t('habits.allHabits')} ({habits.length})
          </Button>
          <Button
            variant={typeFilter === 'POSITIVE' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setTypeFilter('POSITIVE')}
          >
            {t('habits.positiveHabits')} ({habits.filter((h) => h.type === 'POSITIVE').length})
          </Button>
          <Button
            variant={typeFilter === 'UNWANTED' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setTypeFilter('UNWANTED')}
          >
            {t('habits.unwantedHabits')} ({habits.filter((h) => h.type === 'UNWANTED').length})
          </Button>
        </CardContent>
      </Card>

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
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 'var(--space-6)' }}>
          {filteredHabits.map((habit) => {
            const isPositive = habit.type === 'POSITIVE';
            const trends = habit.trends;

            return (
              <Card key={habit.id} style={{ display: 'flex', flexDirection: 'column' }}>
                <CardHeader>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <CardTitle>{habit.title}</CardTitle>
                      {habit.schedule && (
                        <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: 'var(--space-1)' }}>
                          ⏰ {enumLabel(t, habit.schedule.frequency, HABIT_FREQUENCY_KEYS)}
                          {habit.schedule.preferredTimeOfDay
                            ? ` (${enumLabel(t, habit.schedule.preferredTimeOfDay, TIME_OF_DAY_KEYS)})`
                            : ''}
                        </div>
                      )}
                    </div>
                    <Badge variant={isPositive ? 'success' : 'warning'} size="sm">
                      {isPositive ? t('habits.positive') : t('habits.unwanted')}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  {isPositive && habit.desiredOutcome && (
                    <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Target size={14} style={{ flexShrink: 0 }} />
                      <span><strong>{t('habits.desiredOutcome')}:</strong> {habit.desiredOutcome}</span>
                    </p>
                  )}

                  {!isPositive && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                      {habit.cues && (
                        <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Zap size={14} style={{ flexShrink: 0 }} />
                          <span><strong>{t('habits.cues')}:</strong> {habit.cues}</span>
                        </p>
                      )}
                      {habit.replacementHabit && (
                        <div
                          style={{
                            padding: 'var(--space-2)',
                            backgroundColor: 'rgba(52, 199, 89, 0.1)',
                            border: '1px solid rgba(52, 199, 89, 0.3)',
                            borderRadius: 'var(--radius-sm)',
                            fontSize: 'var(--font-size-xs)',
                            color: 'var(--color-status-success)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <Repeat size={14} style={{ flexShrink: 0 }} />
                          <span><strong>{t('habits.replacement')}:</strong> {habit.replacementHabit.title}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Rolling Trends (FR-HABIT-009, FR-HABIT-014) */}
                  {trends && (
                    <div style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: 'var(--space-3)' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-2)', textAlign: 'center' }}>
                        <div style={{ backgroundColor: 'var(--color-bg-elevated)', padding: 'var(--space-2)', borderRadius: 'var(--radius-sm)' }}>
                          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                            7d
                          </div>
                          <div style={{ fontWeight: 'var(--font-weight-bold)', fontSize: 'var(--font-size-sm)' }}>
                            {formatNumber(trends.consistency7Days, locale)}%
                          </div>
                        </div>
                        <div style={{ backgroundColor: 'var(--color-bg-elevated)', padding: 'var(--space-2)', borderRadius: 'var(--radius-sm)' }}>
                          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                            30d
                          </div>
                          <div style={{ fontWeight: 'var(--font-weight-bold)', fontSize: 'var(--font-size-sm)' }}>
                            {formatNumber(trends.consistency30Days, locale)}%
                          </div>
                        </div>
                        <div style={{ backgroundColor: 'var(--color-bg-elevated)', padding: 'var(--space-2)', borderRadius: 'var(--radius-sm)' }}>
                          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                            90d
                          </div>
                          <div style={{ fontWeight: 'var(--font-weight-bold)', fontSize: 'var(--font-size-sm)' }}>
                            {formatNumber(trends.consistency90Days, locale)}%
                          </div>
                        </div>
                      </div>

                      {!isPositive && trends.triggerResiliencePercentage !== undefined && (
                        <div style={{ marginTop: 'var(--space-3)' }}>
                          <ProgressBar
                            value={trends.triggerResiliencePercentage}
                            label={`${t('habits.triggerResilience')}: ${formatNumber(trends.triggerResiliencePercentage, locale)}%`}
                            variant={trends.triggerResiliencePercentage >= 70 ? 'success' : 'warning'}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Check-In Action Buttons */}
                  <div
                    style={{
                      display: 'flex',
                      gap: 'var(--space-2)',
                      marginTop: 'auto',
                      paddingTop: 'var(--space-4)',
                      borderTop: '1px solid var(--color-border-subtle)',
                      flexWrap: 'wrap',
                    }}
                  >
                    {isPositive ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handlePositiveCheckIn(habit)}
                        style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                      >
                        <Check size={14} />
                        <span>{t('habits.checkIn')}</span>
                      </Button>
                    ) : (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleResistedTrigger(habit)}
                          style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                        >
                          <Shield size={14} />
                          <span>{t('habits.resisted')}</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openSlipModal(habit)}
                          style={{ flex: 1, color: 'var(--color-status-warning)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                        >
                          <FileEdit size={14} />
                          <span>{t('habits.logSlip')}</span>
                        </Button>
                      </>
                    )}

                    <Button variant="ghost" size="sm" onClick={() => openEditHabitModal(habit)}>
                      {t('common.edit')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setActiveHabit(habit);
                        setIsDeleteModalOpen(true);
                      }}
                      style={{ color: 'var(--color-status-danger)' }}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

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
