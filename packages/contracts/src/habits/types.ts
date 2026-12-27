// Life OS — Habit Domain Types
// Standards: FR-HABIT-001 through FR-HABIT-015, AGENTS.md §4
// Architectural Rule: Discrete HabitDefinition, HabitSchedule, and HabitRecord models.

import type { ISODateTimeString, UUID } from '../common/types';

export const HABIT_TYPES = ['POSITIVE', 'UNWANTED'] as const;
export type HabitType = (typeof HABIT_TYPES)[number];

export const HABIT_FREQUENCIES = ['DAILY', 'SPECIFIC_DAYS', 'TARGET_COUNT_PER_WEEK'] as const;
export type HabitFrequency = (typeof HABIT_FREQUENCIES)[number];

export const TIMES_OF_DAY = ['ANY_TIME', 'MORNING', 'AFTERNOON', 'EVENING', 'NIGHT'] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

/**
 * Non-punitive record types.
 * Standard: FR-HABIT-006, FR-HABIT-007, FR-HABIT-008
 */
export const HABIT_RECORD_TYPES = [
  'REGULAR_COMPLETION',
  'RESISTED_TRIGGER',
  'COMPLETED_REPLACEMENT',
  'SLIP',
] as const;
export type HabitRecordType = (typeof HABIT_RECORD_TYPES)[number];

/**
 * HabitDefinition Model
 * Defines the intent, cue catalog, perceived consequences, and replacement mapping.
 */
export interface HabitDefinition {
  readonly id: UUID;
  readonly userId: UUID;
  readonly title: string;
  readonly type: HabitType;
  readonly desiredOutcome?: string | null;
  /** Observed cues, triggers, contexts, and emotional states */
  readonly cues?: string | null;
  /** Perceived consequences */
  readonly consequences?: string | null;
  /** Explicit link from an UNWANTED habit to a POSITIVE replacement habit */
  readonly replacementHabitId?: UUID | null;
  readonly goalId?: UUID | null;
  readonly goal?: { readonly id: UUID; readonly title: string } | null;
  readonly areaId?: UUID | null;
  readonly area?: import('../connected/types').AreaSummary | null;
  readonly isArchived: boolean;
  /** Allows pausing during illness/travel without metric penalties */
  readonly isPaused: boolean;
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
}

/**
 * HabitSchedule Model
 * Configures schedule constraints, target days of the week, and preferred timing.
 */
export interface HabitSchedule {
  readonly id: UUID;
  readonly habitDefinitionId: UUID;
  readonly frequency: HabitFrequency;
  /** 0 = Sunday, 1 = Monday, ..., 6 = Saturday */
  readonly targetDaysOfWeek?: readonly number[] | null;
  /** E.g. target 3 times per week */
  readonly targetCountPerPeriod?: number | null;
  readonly preferredTimeOfDay?: TimeOfDay | null;
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
}

/**
 * HabitRecord Model
 * Non-punitive event log capturing routine completions, resisted triggers, slips, and contextual reflections.
 */
export interface HabitRecord {
  readonly id: UUID;
  readonly habitDefinitionId: UUID;
  readonly timestamp: ISODateTimeString;
  readonly recordType: HabitRecordType;
  readonly emotionalState?: string | null;
  readonly contextNote?: string | null;
  /** Forward-looking reflection: "What replacement behavior can be used next time?" */
  readonly recoveryAction?: string | null;
  readonly createdAt: ISODateTimeString;
}

/**
 * Rolling trend metrics (7, 30, 90 days)
 * Standard: FR-HABIT-009, FR-HABIT-014. No punitive streak resets!
 */
export interface HabitRollingTrends {
  readonly consistency7Days: number;
  readonly consistency30Days: number;
  readonly consistency90Days: number;
  /** Trigger resilience %: (Resisted + Completed Replacement) / Total Trigger Events * 100 */
  readonly triggerResiliencePercentage?: number;
  readonly totalCheckIns: number;
  readonly slipsCount: number;
}

export interface HabitRollingTrendsInputRecord {
  readonly timestamp: string | Date;
  readonly recordType: HabitRecordType | string;
}

export interface HabitRollingTrendsInputSchedule {
  readonly frequency: HabitFrequency | string;
  readonly targetDaysOfWeek?: readonly number[] | null;
  readonly targetCountPerPeriod?: number | null;
}

/**
 * Calculates rolling trend metrics (7, 30, 90 days) and trigger resilience.
 * Standards: FR-HABIT-008, FR-HABIT-009, FR-HABIT-014, AGENTS.md §4.1
 */
export function calculateHabitRollingTrends(
  records: readonly HabitRollingTrendsInputRecord[],
  schedule?: HabitRollingTrendsInputSchedule | null,
  referenceDate: Date = new Date()
): HabitRollingTrends {
  const now = referenceDate.getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  const getConsistencyForWindow = (windowDays: number): number => {
    const windowStart = now - windowDays * dayMs;
    const windowRecords = records.filter((r) => {
      const t = typeof r.timestamp === 'string' ? new Date(r.timestamp).getTime() : r.timestamp.getTime();
      return t >= windowStart && t <= now;
    });

    const completionRecords = windowRecords.filter(
      (r) =>
        r.recordType === 'REGULAR_COMPLETION' ||
        r.recordType === 'RESISTED_TRIGGER' ||
        r.recordType === 'COMPLETED_REPLACEMENT'
    );

    const uniqueDates = new Set(
      completionRecords.map((r) => {
        const d = typeof r.timestamp === 'string' ? new Date(r.timestamp) : r.timestamp;
        return d.toISOString().slice(0, 10);
      })
    );
    const completedCount = uniqueDates.size;

    let targetDays = windowDays;
    if (
      schedule &&
      schedule.frequency === 'SPECIFIC_DAYS' &&
      schedule.targetDaysOfWeek &&
      schedule.targetDaysOfWeek.length > 0
    ) {
      targetDays = 0;
      for (let i = 0; i < windowDays; i++) {
        const d = new Date(now - i * dayMs);
        if (schedule.targetDaysOfWeek.includes(d.getUTCDay())) {
          targetDays++;
        }
      }
    } else if (
      schedule &&
      schedule.frequency === 'TARGET_COUNT_PER_WEEK' &&
      schedule.targetCountPerPeriod
    ) {
      targetDays = Math.max(1, Math.round((windowDays / 7) * schedule.targetCountPerPeriod));
    }

    if (targetDays <= 0) targetDays = 1;
    return Math.min(100, Math.max(0, Math.round((completedCount / targetDays) * 100)));
  };

  const consistency7Days = getConsistencyForWindow(7);
  const consistency30Days = getConsistencyForWindow(30);
  const consistency90Days = getConsistencyForWindow(90);

  const resistedCount = records.filter(
    (r) => r.recordType === 'RESISTED_TRIGGER' || r.recordType === 'COMPLETED_REPLACEMENT'
  ).length;
  const slipsCount = records.filter((r) => r.recordType === 'SLIP').length;
  const totalTriggerExposures = resistedCount + slipsCount;

  // No exposure, no rate. Returning 100 for "never triggered" drew a full
  // green ring on a habit that had never been tested at all, which reads as
  // an achievement the person had not made yet.
  const triggerResiliencePercentage =
    totalTriggerExposures > 0 ? Math.round((resistedCount / totalTriggerExposures) * 100) : undefined;

  return {
    consistency7Days,
    consistency30Days,
    consistency90Days,
    triggerResiliencePercentage,
    totalCheckIns: records.length,
    slipsCount,
  };
}
