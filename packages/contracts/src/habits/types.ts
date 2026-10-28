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
