// Life OS — Home & Daily Planning DTOs
// Standards: FR-HOME-001 through FR-HOME-006

import type { ISODateString, ISODateTimeString } from '../common/types';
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

/**
 * One line of the day's receipt: a task or a habit, with how long it is
 * expected to take and whether it is closed.
 */
export interface ReceiptLineDto {
  readonly id: string;
  readonly kind: 'TASK' | 'HABIT';
  readonly title: string;
  /** Minutes this line occupies on the receipt. Never 0. */
  readonly durationMinutes: number;
  readonly isDone: boolean;
  /** "HH:MM" local time, when the line has one. */
  readonly dueTime: string | null;
  readonly projectName: string | null;
  /** True for a task completed after its due date. */
  readonly isLate: boolean;
}

/** The closing state of a day: what the receipt adds up to. */
export interface ReceiptTallyDto {
  readonly itemsDone: number;
  readonly itemsTotal: number;
  /** Minutes of the waking day (16h) not committed to any line on the receipt. */
  readonly freeMinutes: number;
  /** Distinct projects that had at least one line closed today. */
  readonly projectsMoved: number;
}

/** The next day's card shown under a closed receipt. */
export interface ReceiptNextDayDto {
  readonly date: ISODateString;
  /** Items already scheduled for that day. */
  readonly readyCount: number;
  /** Earliest due time on that day, "HH:MM", or null. */
  readonly firstDueTime: string | null;
}

/**
 * The home receipt for one local day. There is no shift and no start/stop
 * state: the receipt simply exists for the day and fills as items close.
 */
export interface DayReceiptDto {
  readonly date: ISODateString;
  readonly timezone: string;
  readonly lines: readonly ReceiptLineDto[];
  /** Lines closed (done) on the receipt. */
  readonly closedCount: number;
  readonly totalCount: number;
  /** The instant the local day ends, as an ISO timestamp. */
  readonly dayEndsAt: ISODateTimeString;
  /** True once the user stamped the day as finished. */
  readonly isClosed: boolean;
  readonly closedAt: ISODateTimeString | null;
  readonly tally: ReceiptTallyDto;
  readonly nextDay: ReceiptNextDayDto;
}
