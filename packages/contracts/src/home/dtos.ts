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
 * The goal a line serves, reached through the task's project. Present only when
 * that project is linked to a goal: a line with no goal carries none rather
 * than a placeholder.
 */
export interface ReceiptGoalDto {
  readonly id: string;
  readonly title: string;
  /** 0..100, computed exactly as the goals screen computes it. */
  readonly progressPercentage: number;
  /** The goal's own numbers, for a fraction like "12 / 24". Null when it has none. */
  readonly currentValue: number | null;
  readonly targetValue: number | null;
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
  /** The goal this line serves, via its project. Null when there is none. */
  readonly goal?: ReceiptGoalDto | null;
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
 * One cell of the week strip: how many open items are due on that day.
 * A day with nothing due carries zero and no number is printed for it.
 */
export interface ReceiptWeekDayDto {
  readonly date: ISODateString;
  /** 0 = Sunday ... 6 = Saturday, in the user's timezone. */
  readonly dayOfWeek: number;
  /** Open (not done, not cancelled) tasks due on that day. */
  readonly openCount: number;
  readonly isToday: boolean;
}

/**
 * The week the strip shows and what it already has to show for itself:
 * seven days from today forward, and how many items were finished in the
 * calendar week containing today (the same week the review reports on).
 */
export interface ReceiptWeekDto {
  readonly days: readonly ReceiptWeekDayDto[];
  readonly weekStart: ISODateString;
  readonly weekEnd: ISODateString;
  /** Tasks completed inside the week containing today. Same rule as the review's "done". */
  readonly doneThisWeek: number;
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
  readonly week: ReceiptWeekDto;
}
