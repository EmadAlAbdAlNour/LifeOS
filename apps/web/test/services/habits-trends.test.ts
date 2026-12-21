// Life OS — Habit Trends & Analytics Calculation Tests
// Standards: FR-HABIT-008, FR-HABIT-009, FR-HABIT-010, FR-HABIT-011, FR-HABIT-012, FR-HABIT-014, NFR-TEST-001

import { describe, expect, it } from 'vitest';
import { computeRollingTrends } from '../../src/lib/services/habits.service';
import type { HabitRecord, HabitSchedule } from '@lifeos/database';

describe('Habit Rolling Trends & Resilience Formulas (FR-HABIT-009, FR-HABIT-014)', () => {
  const refDate = new Date('2026-10-15T12:00:00.000Z');
  const dayMs = 24 * 60 * 60 * 1000;

  function createRecord(daysAgo: number, recordType: HabitRecord['recordType']): HabitRecord {
    return {
      id: `rec-${daysAgo}-${recordType}`,
      userId: 'user-1',
      habitDefinitionId: 'h-1',
      timestamp: new Date(refDate.getTime() - daysAgo * dayMs),
      recordType,
      emotionalState: null,
      contextNote: null,
      recoveryAction: null,
      createdAt: new Date(),
    };
  }

  // The rate is a fraction of exposures. With no exposures there is no rate,
  // and a fabricated 100% drew a full green ring for a habit that had never
  // been tested.
  it('reports no trigger resilience rate when zero triggers have occurred', () => {
    const trends = computeRollingTrends([], null, refDate);
    expect(trends.triggerResiliencePercentage).toBeUndefined();
    expect(trends.consistency7Days).toBe(0);
    expect(trends.consistency30Days).toBe(0);
    expect(trends.consistency90Days).toBe(0);
    expect(trends.totalCheckIns).toBe(0);
    expect(trends.slipsCount).toBe(0);
  });

  it('calculates daily schedule consistency and trigger resilience', () => {
    // In the last 7 days: 5 completions, 1 slip
    const records: HabitRecord[] = [
      createRecord(0, 'REGULAR_COMPLETION'),
      createRecord(1, 'REGULAR_COMPLETION'),
      createRecord(2, 'RESISTED_TRIGGER'),
      createRecord(3, 'COMPLETED_REPLACEMENT'),
      createRecord(4, 'REGULAR_COMPLETION'),
      createRecord(5, 'SLIP'),
      // Days ago 10 (within 30 days)
      createRecord(10, 'REGULAR_COMPLETION'),
      // Days ago 40 (within 90 days)
      createRecord(40, 'REGULAR_COMPLETION'),
      // Days ago 100 (outside 90 days)
      createRecord(100, 'REGULAR_COMPLETION'),
    ];

    const dailySchedule: HabitSchedule = {
      id: 'sch-1',
      habitDefinitionId: 'h-1',
      frequency: 'DAILY',
      targetDaysOfWeek: [],
      targetCountPerPeriod: null,
      preferredTimeOfDay: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const trends = computeRollingTrends(records, dailySchedule, refDate);

    // In 7 days: days 0, 1, 2, 3, 4 completed => 5 / 7 = 71%
    expect(trends.consistency7Days).toBe(71);
    // In 30 days: 6 completed dates / 30 = 20%
    expect(trends.consistency30Days).toBe(20);
    // In 90 days: 7 completed dates / 90 = 8%
    expect(trends.consistency90Days).toBe(8);

    // Resisted = 2 (RESISTED_TRIGGER + COMPLETED_REPLACEMENT), Slips = 1 => 2 / 3 = 67%
    expect(trends.triggerResiliencePercentage).toBe(67);
    expect(trends.slipsCount).toBe(1);
    expect(trends.totalCheckIns).toBe(records.length);
  });

  it('calculates SPECIFIC_DAYS schedule consistency correctly', () => {
    // 2026-10-15 is Thursday (4). Let schedule be Mon (1), Wed (3), Fri (5)
    const specificSchedule: HabitSchedule = {
      id: 'sch-2',
      habitDefinitionId: 'h-1',
      frequency: 'SPECIFIC_DAYS',
      targetDaysOfWeek: [1, 3, 5],
      targetCountPerPeriod: null,
      preferredTimeOfDay: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Completed on Wednesday (day 1 ago) and Monday (day 3 ago)
    const records: HabitRecord[] = [
      createRecord(1, 'REGULAR_COMPLETION'), // Wednesday Oct 14
      createRecord(3, 'REGULAR_COMPLETION'), // Monday Oct 12
    ];

    const trends = computeRollingTrends(records, specificSchedule, refDate);
    // In 7 days (Thu 15 down to Fri 9): target days are Fri 9, Mon 12, Wed 14 => 3 target days
    // 2 completed => 2/3 = 67%
    expect(trends.consistency7Days).toBe(67);
  });

  it('calculates TARGET_COUNT_PER_WEEK schedule consistency', () => {
    const targetSchedule: HabitSchedule = {
      id: 'sch-3',
      habitDefinitionId: 'h-1',
      frequency: 'TARGET_COUNT_PER_WEEK',
      targetDaysOfWeek: [],
      targetCountPerPeriod: 4, // 4 days per week
      preferredTimeOfDay: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // 4 completions in last 7 days
    const records: HabitRecord[] = [
      createRecord(0, 'REGULAR_COMPLETION'),
      createRecord(1, 'REGULAR_COMPLETION'),
      createRecord(2, 'REGULAR_COMPLETION'),
      createRecord(3, 'REGULAR_COMPLETION'),
    ];

    const trends = computeRollingTrends(records, targetSchedule, refDate);
    // Target for 7 days: 4. Completed: 4 => 100%
    expect(trends.consistency7Days).toBe(100);
  });

  it('clamps consistency to 100% when completions exceed target', () => {
    const targetSchedule: HabitSchedule = {
      id: 'sch-4',
      habitDefinitionId: 'h-1',
      frequency: 'TARGET_COUNT_PER_WEEK',
      targetDaysOfWeek: [],
      targetCountPerPeriod: 2,
      preferredTimeOfDay: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // 5 completions in 7 days (exceeds 2)
    const records: HabitRecord[] = [
      createRecord(0, 'REGULAR_COMPLETION'),
      createRecord(1, 'REGULAR_COMPLETION'),
      createRecord(2, 'REGULAR_COMPLETION'),
      createRecord(3, 'REGULAR_COMPLETION'),
      createRecord(4, 'REGULAR_COMPLETION'),
    ];

    const trends = computeRollingTrends(records, targetSchedule, refDate);
    expect(trends.consistency7Days).toBe(100);
  });
});
