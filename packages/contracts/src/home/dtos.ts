// Life OS — Home & Daily Planning DTOs
// Standards: FR-HOME-001 through FR-HOME-006

import type { ISODateString } from '../common/types';
import type { HabitWithScheduleDto } from '../habits/dtos';
import type { TaskDto } from '../tasks/dtos';

export interface UpcomingDeadlineItemDto {
  readonly id: string;
  readonly title: string;
  readonly type: 'TASK' | 'PROJECT' | 'GOAL';
  readonly dueDate: ISODateString;
  readonly priority?: string | null;
  readonly status: string;
}

export interface DailyPlanningSnapshotDto {
  readonly date: ISODateString; // YYYY-MM-DD
  /** Up to 5 prioritized tasks due today or explicitly pinned for today */
  readonly priorities: readonly TaskDto[];
  /** Overdue tasks (due in past and status != DONE / CANCELLED) */
  readonly overdueTasks: readonly TaskDto[];
  /** Pending habit check-ins scheduled for today */
  readonly pendingHabits: readonly HabitWithScheduleDto[];
  /** Seven-day upcoming deadlines feed (FR-HOME-002) */
  readonly upcomingDeadlines?: readonly UpcomingDeadlineItemDto[];
  /** Completed tasks count today */
  readonly completedTasksCount: number;
  /** Total scheduled tasks count today */
  readonly totalTasksCount: number;
  /** Completed habit check-ins today */
  readonly completedHabitsCount: number;
  /** Total scheduled habits today */
  readonly totalHabitsCount: number;
  /**
   * Daily Completion Progress:
   * (Completed Items / Total Scheduled Items) * 100
   */
  readonly dailyProgressPercentage: number;
}
