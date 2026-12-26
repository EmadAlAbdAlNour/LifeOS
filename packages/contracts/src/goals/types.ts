// Life OS — Goal Domain Types
// Standards: FR-GOAL-001 through FR-GOAL-007

import type { ISODateString, ISODateTimeString, UUID } from '../common/types';

export const GOAL_METRIC_TYPES = ['NUMERIC', 'TASK_AGGREGATE', 'HABIT_CONSISTENCY'] as const;
export type GoalMetricType = (typeof GOAL_METRIC_TYPES)[number];

export const GOAL_STATUSES = ['ACTIVE', 'COMPLETED', 'ARCHIVED'] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const GOAL_VELOCITY_STATUSES = ['ON_TRACK', 'AT_RISK', 'BEHIND', 'EXPIRED'] as const;
export type GoalVelocityStatus = (typeof GOAL_VELOCITY_STATUSES)[number];

export interface GoalMilestone {
  readonly id: UUID;
  readonly goalId: UUID;
  readonly title: string;
  readonly targetDate?: ISODateString | null;
  readonly targetValue?: number | null;
  readonly isCompleted: boolean;
  readonly order?: number;
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
}

export interface Goal {
  readonly id: UUID;
  readonly userId: UUID;
  readonly title: string;
  readonly description?: string | null;
  readonly category?: string | null;
  readonly targetDate?: ISODateString | null;
  readonly metricType: GoalMetricType;
  /** For NUMERIC goals */
  readonly initialValue?: number | null;
  readonly currentValue?: number | null;
  readonly targetValue?: number | null;
  readonly unit?: string | null;
  readonly status: GoalStatus;
  readonly areaId?: UUID | null;
  readonly area?: import('../connected/types').AreaSummary | null;
  readonly milestones: readonly GoalMilestone[];
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
}

/**
 * Deterministic formulaic progress calculation for NUMERIC goals.
 * Standard: FR-GOAL-003:
 * Progress % = min(100, max(0, ((currentValue - initialValue) / (targetValue - initialValue)) * 100))
 */
export function calculateNumericGoalProgress(
  currentValue: number,
  initialValue: number,
  targetValue: number
): number {
  const span = targetValue - initialValue;
  if (span === 0) {
    return currentValue >= targetValue ? 100 : 0;
  }
  const progress = ((currentValue - initialValue) / span) * 100;
  return Math.min(100, Math.max(0, Math.round(progress)));
}
