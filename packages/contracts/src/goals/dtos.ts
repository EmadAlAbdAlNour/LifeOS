// Life OS — Goal Data Transfer Objects (DTOs)
// Standards: FR-GOAL-001 through FR-GOAL-007

import type { PaginationParams } from '../common/pagination';
import type { ISODateString, UUID } from '../common/types';
import type { Goal, GoalMetricType, GoalMilestone, GoalStatus, GoalVelocityStatus } from './types';

export interface CreateGoalMilestoneInput {
  readonly title: string;
  readonly targetDate?: ISODateString | null;
  readonly targetValue?: number | null;
  readonly isCompleted?: boolean;
}

export interface UpdateGoalMilestoneInput {
  readonly title?: string;
  readonly order?: number;
  readonly targetDate?: ISODateString | null;
  readonly targetValue?: number | null;
  readonly isCompleted?: boolean;
}

export interface CreateGoalInput {
  readonly title: string;
  readonly description?: string | null;
  readonly category?: string | null;
  readonly targetDate?: ISODateString | null;
  readonly metricType: GoalMetricType;
  readonly initialValue?: number | null;
  readonly currentValue?: number | null;
  readonly targetValue?: number | null;
  readonly unit?: string | null;
  readonly status?: GoalStatus;
  readonly areaId?: UUID | null;
  readonly milestones?: readonly CreateGoalMilestoneInput[];
}

export interface UpdateGoalInput {
  readonly title?: string;
  readonly description?: string | null;
  readonly category?: string | null;
  readonly targetDate?: ISODateString | null;
  readonly initialValue?: number | null;
  readonly currentValue?: number | null;
  readonly targetValue?: number | null;
  readonly unit?: string | null;
  readonly status?: GoalStatus;
  readonly areaId?: UUID | null;
}

export interface GoalQueryFilter extends PaginationParams {
  readonly status?: GoalStatus | readonly GoalStatus[];
  readonly metricType?: GoalMetricType;
  readonly category?: string;
  readonly areaId?: UUID | 'none';
  readonly search?: string;
  readonly includeArchived?: boolean;
}

export interface GoalDto extends Goal {
  readonly progressPercentage: number;
  readonly linkedHabits?: readonly { readonly id: UUID; readonly title: string; readonly consistency30d: number | null }[];
  /**
   * False when the goal has nothing to measure - no numeric target, no linked
   * tasks, no milestones. The percentage is then a placeholder, not a result,
   * and the interface shows a dash instead of a figure.
   */
  readonly measurable?: boolean;
  readonly velocityStatus?: GoalVelocityStatus;
}

export type GoalMilestoneDto = GoalMilestone;
