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

/** One open task as the home's task card prints it. */
export interface HomeTaskItemDto {
  readonly id: string;
  readonly title: string;
  readonly projectName: string | null;
  /** "HH:MM" local time the task was due, or null. */
  readonly dueTime: string | null;
  /** The task's due date has passed and it is still open. */
  readonly isOverdue: boolean;
  readonly isDueToday: boolean;
}

/** One project row on the home's projects card. */
export interface HomeProjectItemDto {
  readonly id: string;
  readonly name: string;
  /**
   * 0..100, computed exactly as the projects screen computes it, or null when
   * the project has nothing to count. Zero is not the same as none done, so an
   * unmeasured project prints «—» and draws no bar.
   */
  readonly progressPercentage: number | null;
}

/** One upcoming deadline row. */
export interface HomeUpcomingItemDto {
  readonly id: string;
  readonly title: string;
  readonly kind: 'TASK' | 'PROJECT' | 'GOAL';
  readonly dueDate: ISODateString;
  /** "HH:MM" for tasks that carry a time, else null. */
  readonly dueTime: string | null;
}

/**
 * The home dashboard's own numbers. Every field is nullable on purpose: a
 * number the model cannot supply is absent, and the screen prints «—» rather
 * than a placeholder.
 */
export interface HomeOverviewDto {
  readonly activeProjects: number | null;
  /** Mean progress across active goals, 0..100. */
  readonly goalsProgress: number | null;
  /** Habit completions over the last seven days, 0..100. */
  readonly habitsAdherence: number | null;
  /** How many habit check-ins that percentage is built from. */
  readonly habitsCheckIns: number | null;
  /**
   * Completions per day for the last seven days, oldest first. The habits card
   * draws this as its area chart; a day with no completions is a real zero.
   */
  readonly habitsSeries: readonly number[];
  /**
   * The money metric: this month's income minus expense. It is the fourth
   * overview ring, so it is null (and the ring prints «—») when the month has
   * no transactions to add up.
   */
  /** Exact decimal string. */
  readonly balance: string | null;
  readonly balanceCurrency: string;
}

export interface HomeFinanceDto {
  readonly currency: string;
  /** Exact decimal strings (Phase 0): money never travels as a float. */
  readonly income: string | null;
  readonly expense: string | null;
  /** income − expense for the month, exact decimal string. */
  readonly net: string | null;
  /** Cumulative spend chart points (display-only approximations of exact sums). */
  readonly series: readonly number[];
  /** Sum of this month's budgets, exact decimal string, when any exist. */
  readonly budgetCeiling: string | null;
  /** True when the month's spending is at or under the ceiling. */
  readonly withinBudget: boolean | null;
  /**
   * This month's net against the same number of days of last month, percent.
   * Null when last month had nothing to compare against.
   */
  readonly changePercentage: number | null;
}

export interface HomeWeekDayDto {
  readonly date: ISODateString;
  /** 0 = Sunday … 6 = Saturday, in the user's timezone. */
  readonly dayOfWeek: number;
  readonly openCount: number;
  readonly isToday: boolean;
}

export interface HomeWeekDto {
  readonly days: readonly HomeWeekDayDto[];
  readonly doneThisWeek: number;
  /** Completions in the previous calendar week; null when there is nothing to compare. */
  readonly doneLastWeek: number | null;
  /** Week-over-week change in completions, percent. Null without a previous week. */
  readonly deltaPercentage: number | null;
}

/** A recent note, as the home screen lists it. */
export interface HomeNoteItemDto {
  readonly id: string;
  readonly title: string;
  readonly updatedAt: ISODateTimeString;
  /** The note's first tag, when it has one. */
  readonly tag: string | null;
  /** The opening of the note's text, for the list's second line. */
  readonly snippet: string;
}

/** Consecutive days with at least one habit check-in, plus the last seven. */
export interface HomeStreakDto {
  readonly days: number;
  readonly series: readonly number[];
}

/** Everything the home screen prints, in one payload. */
export interface HomeDashboardDto {
  readonly greetingName: string | null;
  readonly date: ISODateString;
  readonly timezone: string;
  readonly nowIso: ISODateTimeString;
  readonly receipt: DayReceiptDto;
  readonly openTasks: readonly HomeTaskItemDto[];
  readonly overdueCount: number;
  readonly overview: HomeOverviewDto;
  readonly finance: HomeFinanceDto;
  readonly projects: readonly HomeProjectItemDto[];
  readonly upcoming: readonly HomeUpcomingItemDto[];
  readonly week: HomeWeekDto;
  readonly notes: readonly HomeNoteItemDto[];
  readonly streak: HomeStreakDto;
  /** Per-currency month totals, exact decimal strings, never combined. */
  readonly financeByCurrency?: readonly import('../connected/types').CurrencyTotalsDto[];
  readonly inboxCount?: number;
  readonly organizeCount?: number;
  readonly recentActivity?: readonly { readonly type: string; readonly id: string; readonly title: string; readonly updatedAt: ISODateTimeString }[];
}
