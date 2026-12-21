// Life OS — Weekly Review Data Transfer Objects
// Standards: FR-HOME-006, FR-PROJ-005

import type { ISODateString, ISODateTimeString, UUID } from '../common/types';
import type { ProjectStatus } from '../projects/types';
import type { ReviewSlot } from './types';

/** What actually happened in the week: planned, done, and done-late counts. */
export interface WeeklyActualDto {
  /** Tasks whose due date falls inside the week (cancelled tasks excluded). */
  readonly planned: number;
  /** Tasks completed inside the week, whenever they were due. */
  readonly done: number;
  /** Of `done`, the tasks completed after their due date. */
  readonly late: number;
}

/** One column of the week strip: a calendar day and how many items were completed on it. */
export interface WeeklyDayDto {
  readonly date: ISODateString;
  /** 0 = Sunday ... 6 = Saturday, in the user's timezone. */
  readonly dayOfWeek: number;
  /** Non-cancelled tasks whose due date falls on this calendar day. */
  readonly plannedCount: number;
  /** Tasks completed on this calendar day, regardless of their due date. */
  readonly completedCount: number;
}

/** A project's movement against its own plan for the week. */
export interface ProjectMovementDto {
  readonly id: UUID;
  readonly name: string;
  readonly status: ProjectStatus;
  /** Tasks of this project due inside the week. */
  readonly planned: number;
  /** Of those, the ones completed. */
  readonly done: number;
  /** done / planned as a 0-100 integer; 0 when nothing was planned. */
  readonly progressPercentage: number;
  /** Days since the last completed task or milestone in this project (capped at 999). */
  readonly stallDays: number;
  /** True when nothing in this project moved inside the week. */
  readonly isStalled: boolean;
  readonly lastActivityAt: ISODateTimeString | null;
}

/** An item that slipped more than once inside the week. */
export interface SlippedItemDto {
  /** The task id, or the recurring series id when the task is a recurring instance. */
  readonly id: UUID;
  readonly title: string;
  readonly projectName: string | null;
  /** Reschedules plus late completions recorded in the week. */
  readonly slipCount: number;
  /** How many times its due date was pushed later inside the week. */
  readonly rescheduleCount: number;
  /** How many times it was completed after its due date inside the week. */
  readonly lateCount: number;
}

/** One of the three items proposed for next week. */
export interface NextWeekItemDto {
  /** 1-based position, 1 is the first thing to do. */
  readonly rank: number;
  readonly taskId: UUID;
  readonly title: string;
  readonly projectName: string | null;
  /** The day it is proposed for (YYYY-MM-DD). */
  readonly date: ISODateString;
  /** 0 = Sunday ... 6 = Saturday, in the user's timezone. */
  readonly dayOfWeek: number;
  readonly slot: ReviewSlot;
  /** The task's own due time when it has one, else the slot's start time ("HH:MM"). */
  readonly startTime: string;
}

/** Everything the weekly review screen presents. */
export interface WeeklyReviewDto {
  readonly weekStart: ISODateString;
  readonly weekEnd: ISODateString;
  readonly timezone: string;
  readonly days: readonly WeeklyDayDto[];
  readonly actual: WeeklyActualDto;
  /** Days of the week with at least one completed item. */
  readonly daysClosed: number;
  readonly daysInWeek: number;
  /** Projects with movement in the week, most progress first, then the stalled ones. */
  readonly projects: readonly ProjectMovementDto[];
  /** Tasks due this week that belong to no project. They are counted in
      `actual.planned` and in no project row, so the review prints them as their
      own row and the column adds up to the total above it. Null when there are
      none, so a week without them shows no row at all. */
  readonly unassigned: { readonly planned: number; readonly done: number } | null;
  /** Items that slipped more than once in the week. */
  readonly slipped: readonly SlippedItemDto[];
  /** Up to three items proposed for next week. */
  readonly nextWeek: readonly NextWeekItemDto[];
  /** The first day of next week (YYYY-MM-DD). The range above the list prints
      this and nextWeekEnd: printing weekEnd at both ends read as one date
      repeated, because weekEnd is this week's last day. */
  readonly nextWeekStart: ISODateString;
  /** The last day of next week (YYYY-MM-DD). */
  readonly nextWeekEnd: ISODateString;
}
