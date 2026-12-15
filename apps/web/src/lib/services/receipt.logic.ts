// Life OS — Day Receipt Calculations (pure, deterministic)
// Standards: FR-HOME-001..006, AGENTS.md §2.1
//
// The receipt is the home screen: one line per thing the day asks of you,
// struck through when it is done, with a countdown to the end of the day and a
// closing stamp. There is no shift state machine — a line is simply open or
// closed, and the day can be stamped finished at any time.

import type { ReceiptGoalDto, ReceiptLineDto, ReceiptTallyDto } from '@lifeos/contracts';
import { getLocalDateString } from '../timezone';

/** Fallback duration when a task has no explicit estimate, by priority. */
export const PRIORITY_DURATION_MINUTES: Record<string, number> = {
  P1_URGENT: 45,
  P2_HIGH: 30,
  P3_MEDIUM: 20,
  P4_LOW: 10,
};

/** Habits are cheap lines; they get a fixed slot on the receipt. */
export const HABIT_DURATION_MINUTES = 10;

/**
 * The waking day the receipt measures free time against: 16 hours. Chosen as a
 * constant rather than derived so the closing tally is stable day to day.
 */
export const DAY_BUDGET_MINUTES = 16 * 60;

export interface ReceiptTaskLike {
  readonly id: string;
  readonly title: string;
  readonly status: string;
  readonly priority: string;
  readonly projectId: string | null;
  readonly projectName: string | null;
  /** The goal the task's project is linked to, already computed. */
  readonly goal?: ReceiptGoalDto | null;
  readonly dueDate: string | null;
  readonly dueTime: string | null;
  readonly completedAt: string | null;
  readonly estimatedMinutes: number | null;
  readonly isPinnedForToday: boolean;
  readonly createdAt: string;
}

export interface ReceiptHabitLike {
  readonly id: string;
  readonly title: string;
  readonly isDone: boolean;
  readonly dueTime: string | null;
}

export function taskDurationMinutes(task: Pick<ReceiptTaskLike, 'estimatedMinutes' | 'priority'>): number {
  if (task.estimatedMinutes && task.estimatedMinutes > 0) return Math.round(task.estimatedMinutes);
  return PRIORITY_DURATION_MINUTES[task.priority] ?? 20;
}

function completedLocalDate(task: ReceiptTaskLike, timeZone: string): string | null {
  if (!task.completedAt) return null;
  return getLocalDateString(timeZone, new Date(task.completedAt));
}

/**
 * Tasks that belong on `date`'s receipt: due that day, completed that day, or
 * pinned for today when `date` is today. Cancelled tasks never appear.
 */
export function taskBelongsToReceipt(
  task: ReceiptTaskLike,
  date: string,
  timeZone: string,
  isToday: boolean
): boolean {
  if (task.status === 'CANCELLED') return false;
  if (task.dueDate === date) return true;
  if (completedLocalDate(task, timeZone) === date) return true;
  if (isToday && task.isPinnedForToday && task.status !== 'DONE') return true;
  return false;
}

export function buildTaskLines(
  tasks: readonly ReceiptTaskLike[],
  date: string,
  timeZone: string,
  isToday: boolean
): ReceiptLineDto[] {
  const lines = tasks
    .filter((task) => taskBelongsToReceipt(task, date, timeZone, isToday))
    .map<ReceiptLineDto>((task) => ({
      id: task.id,
      kind: 'TASK',
      title: task.title,
      durationMinutes: taskDurationMinutes(task),
      isDone: task.status === 'DONE',
      dueTime: task.dueTime,
      projectName: task.projectName,
      isLate: isTaskLate(task, timeZone),
      goal: task.goal ?? null,
    }));

  return sortLines(lines);
}

function isTaskLate(task: ReceiptTaskLike, timeZone: string): boolean {
  if (task.status !== 'DONE' || !task.dueDate || !task.completedAt) return false;
  const completedDate = getLocalDateString(timeZone, new Date(task.completedAt));
  return completedDate > task.dueDate;
}

export function buildHabitLines(habits: readonly ReceiptHabitLike[]): ReceiptLineDto[] {
  return sortLines(
    habits.map<ReceiptLineDto>((habit) => ({
      id: habit.id,
      kind: 'HABIT',
      title: habit.title,
      durationMinutes: HABIT_DURATION_MINUTES,
      isDone: habit.isDone,
      dueTime: habit.dueTime,
      projectName: null,
      isLate: false,
      goal: null,
    }))
  );
}

/** Closed lines first, then by time of day, then by title. */
export function sortLines(lines: readonly ReceiptLineDto[]): ReceiptLineDto[] {
  return [...lines].sort((a, b) => {
    if (a.isDone !== b.isDone) return a.isDone ? -1 : 1;
    const aTime = a.dueTime ?? '99:99';
    const bTime = b.dueTime ?? '99:99';
    if (aTime !== bTime) return aTime.localeCompare(bTime);
    return a.title.localeCompare(b.title);
  });
}

export function computeTally(
  lines: readonly ReceiptLineDto[],
  projectIdsMoved: readonly string[]
): ReceiptTallyDto {
  const totalMinutes = lines.reduce((sum, line) => sum + line.durationMinutes, 0);
  return {
    itemsDone: lines.filter((line) => line.isDone).length,
    itemsTotal: lines.length,
    freeMinutes: Math.max(0, DAY_BUDGET_MINUTES - totalMinutes),
    projectsMoved: new Set(projectIdsMoved).size,
  };
}

/** "2س 45د" / "2h 45m" formatting is a presentation concern; this is the raw split. */
export function splitMinutes(totalMinutes: number): { hours: number; minutes: number } {
  const safe = Math.max(0, Math.round(totalMinutes));
  return { hours: Math.floor(safe / 60), minutes: safe % 60 };
}
