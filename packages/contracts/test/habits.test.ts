import { describe, expect, it } from 'vitest';
import {
  HABIT_MEDICAL_DISCLAIMER_AR,
  HABIT_MEDICAL_DISCLAIMER_EN,
  HABIT_RECORD_TYPES,
  HABIT_TYPES,
  calculateHabitRollingTrends,
  type HabitDefinition,
  type HabitRecord,
  type HabitSchedule,
} from '../src/habits';

describe('Habit Domain Architecture & Non-Punitive Model (packages/contracts)', () => {
  it('mandates clear medical disclaimers in English and Arabic (FR-HABIT-015)', () => {
    expect(HABIT_MEDICAL_DISCLAIMER_EN).toContain(
      'Life OS is a personal habit and productivity tool'
    );
    expect(HABIT_MEDICAL_DISCLAIMER_EN).toContain('does not provide medical advice');
    expect(HABIT_MEDICAL_DISCLAIMER_AR).toContain(
      'لايف أو إس هو أداة شخصية لإدارة العادات والإنتاجية'
    );
    expect(HABIT_MEDICAL_DISCLAIMER_AR).toContain('لا يقدم النظام أي نصائح طبية');
  });

  it('supports POSITIVE and UNWANTED habit workflows (FR-HABIT-001)', () => {
    expect(HABIT_TYPES).toEqual(['POSITIVE', 'UNWANTED']);
  });

  it('defines non-punitive, non-shame record types without streak resets (FR-HABIT-006, FR-HABIT-008)', () => {
    expect(HABIT_RECORD_TYPES).toEqual([
      'REGULAR_COMPLETION',
      'RESISTED_TRIGGER',
      'COMPLETED_REPLACEMENT',
      'SLIP',
    ]);
  });

  it('preserves architectural distinction between HabitDefinition, HabitSchedule, and HabitRecord (FR-HABIT-013)', () => {
    const definition: HabitDefinition = {
      id: '11111111-1111-4111-8111-111111111111',
      userId: '22222222-2222-4222-8222-222222222222',
      title: 'Late Night Screen Time',
      type: 'UNWANTED',
      cues: 'Fatigue, sitting in bed with phone',
      consequences: 'Poor sleep, sluggish morning',
      replacementHabitId: '33333333-3333-4333-8333-333333333333',
      isArchived: false,
      isPaused: false,
      createdAt: '2026-10-28T00:00:00.000Z',
      updatedAt: '2026-10-28T00:00:00.000Z',
    };

    const schedule: HabitSchedule = {
      id: '44444444-4444-4444-8444-444444444444',
      habitDefinitionId: definition.id,
      frequency: 'DAILY',
      preferredTimeOfDay: 'NIGHT',
      createdAt: '2026-10-28T00:00:00.000Z',
      updatedAt: '2026-10-28T00:00:00.000Z',
    };

    const record: HabitRecord = {
      id: '55555555-5555-4555-8555-555555555555',
      habitDefinitionId: definition.id,
      timestamp: '2026-10-28T22:30:00.000Z',
      recordType: 'SLIP',
      emotionalState: 'Stressed',
      contextNote: 'Browsed news for 20 minutes in bed',
      recoveryAction: 'Place phone on desk across the room before reading book',
      createdAt: '2026-10-28T22:35:00.000Z',
    };

    expect(definition.id).toBe(schedule.habitDefinitionId);
    expect(schedule.habitDefinitionId).toBe(record.habitDefinitionId);
    expect(record.recordType).toBe('SLIP');
    expect(record.recoveryAction).toBeDefined();
  });

  it('calculates habit rolling trends with ISO string timestamps and zero-match schedules (FR-HABIT-009, FR-HABIT-014)', () => {
    const refDate = new Date('2026-10-15T12:00:00.000Z');
    const records = [
      { timestamp: '2026-10-14T10:00:00.000Z', recordType: 'REGULAR_COMPLETION' },
      { timestamp: '2026-10-13T10:00:00.000Z', recordType: 'RESISTED_TRIGGER' },
      { timestamp: '2026-10-12T10:00:00.000Z', recordType: 'SLIP' },
    ];

    // Schedule on a day of week that has 0 matches (e.g. empty targetDaysOfWeek or non-matching)
    const trendsZeroSchedule = calculateHabitRollingTrends(
      records,
      { frequency: 'SPECIFIC_DAYS', targetDaysOfWeek: [] },
      refDate
    );
    expect(trendsZeroSchedule.consistency7Days).toBeGreaterThan(0);
    expect(trendsZeroSchedule.triggerResiliencePercentage).toBe(50); // 1 resisted / (1 resisted + 1 slip) = 50%

    // Target count per week
    const trendsTargetCount = calculateHabitRollingTrends(
      records,
      { frequency: 'TARGET_COUNT_PER_WEEK', targetCountPerPeriod: 3 },
      refDate
    );
    expect(trendsTargetCount.consistency7Days).toBe(67); // 2 completions / 3 target = 67%
  });
});
