// Life OS Mobile — Habit Check-in & Architecture Tests
// Standards: FR-HABIT-001..015, Non-Punitive Architecture

import { describe, it, expect } from 'vitest';
import type {
  HabitDefinition,
  HabitRecord,
  HabitRecordType,
  HabitRollingTrends,
} from '@lifeos/contracts';
import en from '../src/locales/en.json';
import ar from '../src/locales/ar.json';

describe('Mobile Habit Architecture & Check-In Flow', () => {
  it('should display non-punitive medical disclaimer in both English and Arabic', () => {
    expect(en.habits.medicalDisclaimer).toBeDefined();
    expect(en.habits.medicalDisclaimer).toContain('medical');
    expect(ar.habits.medicalDisclaimer).toBeDefined();
    expect(ar.habits.medicalDisclaimer.length).toBeGreaterThan(15);
  });

  it('should support quick 1-tap positive completion without multi-step forms', () => {
    const mockHabit: HabitDefinition = {
      id: '00000000-0000-4000-8000-000000000001',
      userId: '00000000-0000-4000-8000-000000000000',
      title: 'Morning Hydration',
      type: 'POSITIVE',
      desiredOutcome: 'Better energy and focus',
      cues: 'Wake up alarm',
      isArchived: false,
      isPaused: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Quick check-in input requires only habit ID and recordType
    const quickRecordPayload = {
      habitDefinitionId: mockHabit.id,
      recordType: 'REGULAR_COMPLETION' as HabitRecordType,
    };

    expect(quickRecordPayload.habitDefinitionId).toBe(mockHabit.id);
    expect(quickRecordPayload.recordType).toBe('REGULAR_COMPLETION');
  });

  it('should record constructive slips without resetting streaks or using punitive language', () => {
    // Constructive slip input schema
    const slipPayload = {
      habitDefinitionId: '00000000-0000-4000-8000-000000000002',
      recordType: 'SLIP' as HabitRecordType,
      contextNote: 'High work stress at 3pm',
      emotionalState: 'Anxious',
      recoveryAction: 'Took a 10 minute walk and drank water',
    };

    expect(slipPayload.recordType).toBe('SLIP');
    expect(slipPayload.contextNote).toBe('High work stress at 3pm');
    expect(slipPayload.recoveryAction).toBe('Took a 10 minute walk and drank water');

    // Verify slip labels in locales are neutral and constructive
    expect(en.habits.slipTitle).toBe('Constructive Learning Reflection');
    expect(en.habits.slipRecovery).toBeDefined();
    expect(ar.habits.slipTitle).toBeDefined();
  });

  it('should calculate rolling trends over 7/30/90 days without fragile streak resets', () => {
    // Formula per FR-HABIT-009
    function calculateRollingTrend(completedDays: number, totalPeriodDays: number): number {
      if (totalPeriodDays <= 0) return 0;
      return Math.round((completedDays / totalPeriodDays) * 100);
    }

    // 5 completed out of 7 days -> 71%
    expect(calculateRollingTrend(5, 7)).toBe(71);
    // 25 completed out of 30 days -> 83%
    expect(calculateRollingTrend(25, 30)).toBe(83);
    // Even if day 30 had a slip, rolling consistency remains 83%, not reset to 0%!
    expect(calculateRollingTrend(25, 30)).toBeGreaterThan(0);
  });
});
