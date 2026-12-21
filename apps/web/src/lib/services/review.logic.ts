// Life OS — Weekly Review Calculations (pure, deterministic)
// Standards: FR-HOME-006 (weekly review), FR-PROJ-005, AGENTS.md §2.1 (no AI, no paid APIs)
//
// Every number the review screen shows is computed here from rows the caller
// already loaded. No database access, no clock reads: the caller passes `now`
// and the window, so the whole screen is reproducible in a unit test.

import type {
  NextWeekItemDto,
  ProjectMovementDto,
  ProjectStatus,
  ReviewSlot,
  SlippedItemDto,
  WeeklyActualDto,
  WeeklyDayDto,
} from '@lifeos/contracts';
import { calendarDayDiff, addCalendarDays, getLocalDateString } from '../timezone';

export interface ReviewWindow {
  readonly start: string;
  readonly end: string;
}

export interface TaskLike {
  readonly id: string;
  readonly title: string;
  readonly status: string;
  readonly priority: string;
  readonly dueDate: string | null;
  readonly dueTime: string | null;
  readonly completedAt: string | null;
  readonly projectId: string | null;
  readonly parentTaskId: string | null;
  readonly createdAt: string;
}

export interface DueDateChangeLike {
  readonly taskId: string;
  readonly fromDueDate: string | null;
  readonly toDueDate: string | null;
  readonly createdAt: string;
}

export interface ProjectLike {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly createdAt: string;
}

export interface MilestoneLike {
  readonly projectId: string;
  readonly isCompleted: boolean;
  readonly updatedAt: string;
}

const PRIORITY_ORDER: Record<string, number> = {
  P1_URGENT: 0,
  P2_HIGH: 1,
  P3_MEDIUM: 2,
  P4_LOW: 3,
};

const SLOT_ORDER: readonly ReviewSlot[] = ['MORNING', 'MIDDAY', 'EVENING'];
const SLOT_START_TIME: Record<ReviewSlot, string> = {
  MORNING: '09:00',
  MIDDAY: '13:00',
  EVENING: '19:00',
};

/** 0 = Sunday ... 6 = Saturday for a YYYY-MM-DD string. */
export function dayOfWeekOf(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** First day of the week containing `dateStr`, honouring Sunday (0), Monday (1), or Saturday (6). */
export function weekStartFor(dateStr: string, weekStartsOn: number): string {
  const startsOn = weekStartsOn === 0 || weekStartsOn === 6 ? weekStartsOn : 1;
  const current = dayOfWeekOf(dateStr);
  const delta = (current - startsOn + 7) % 7;
  return addCalendarDays(dateStr, -delta);
}

export function weekWindowFor(dateStr: string, weekStartsOn: number): ReviewWindow {
  const start = weekStartFor(dateStr, weekStartsOn);
  return { start, end: addCalendarDays(start, 6) };
}

export function daysBetween(start: string, end: string): string[] {
  const total = calendarDayDiff(start, end);
  const days: string[] = [];
  for (let index = 0; index <= total; index += 1) {
    days.push(addCalendarDays(start, index));
  }
  return days;
}

/** True when a task was completed after the end of its due date (or its due time, same day). */
export function isCompletedLate(task: TaskLike, timeZone: string): boolean {
  if (!task.dueDate || !task.completedAt) return false;
  const completedDate = getLocalDateString(timeZone, new Date(task.completedAt));
  if (completedDate > task.dueDate) return true;
  if (completedDate < task.dueDate) return false;

  // Same local day: only a due time can make it late.
  if (!task.dueTime) return false;
  const completedTime = getLocalTimeOf(task.completedAt, timeZone);
  return completedTime > task.dueTime;
}

function getLocalTimeOf(isoTimestamp: string, timeZone: string): string {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  });
  const parts = formatter.formatToParts(new Date(isoTimestamp));
  const hour = (parts.find((p) => p.type === 'hour')?.value ?? '00').padStart(2, '0');
  const minute = (parts.find((p) => p.type === 'minute')?.value ?? '00').padStart(2, '0');
  return `${hour === '24' ? '00' : hour}:${minute}`;
}

export function isDueInWindow(task: TaskLike, window: ReviewWindow): boolean {
  if (!task.dueDate) return false;
  return task.dueDate >= window.start && task.dueDate <= window.end;
}

export function isCompletedInWindow(task: TaskLike, window: ReviewWindow, timeZone: string): boolean {
  if (!task.completedAt) return false;
  const completedDate = getLocalDateString(timeZone, new Date(task.completedAt));
  return completedDate >= window.start && completedDate <= window.end;
}

/** Planned = due inside the week; done = completed inside the week; late = of those, after due. */
export function computeActual(tasks: readonly TaskLike[], window: ReviewWindow, timeZone: string): WeeklyActualDto {
  const planned = tasks.filter((task) => task.status !== 'CANCELLED' && isDueInWindow(task, window)).length;
  const completed = tasks.filter(
    (task) => task.status === 'DONE' && isCompletedInWindow(task, window, timeZone)
  );
  const late = completed.filter((task) => isCompletedLate(task, timeZone)).length;
  return { planned, done: completed.length, late };
}

/** One column per day of the week with how many items closed on it. */
export function computeDays(
  tasks: readonly TaskLike[],
  window: ReviewWindow,
  timeZone: string
): WeeklyDayDto[] {
  const completedByDay = new Map<string, number>();
  const plannedByDay = new Map<string, number>();
  for (const day of daysBetween(window.start, window.end)) {
    completedByDay.set(day, 0);
    plannedByDay.set(day, 0);
  }
  for (const task of tasks) {
    // A task is planned on its due date, even when it was completed later.
    // Cancelled tasks were not part of the plan and must not inflate the count.
    if (task.status !== 'CANCELLED' && task.dueDate && plannedByDay.has(task.dueDate)) {
      plannedByDay.set(task.dueDate, (plannedByDay.get(task.dueDate) ?? 0) + 1);
    }
    if (task.status !== 'DONE' || !task.completedAt) continue;
    const completedDay = getLocalDateString(timeZone, new Date(task.completedAt));
    if (completedByDay.has(completedDay)) {
      completedByDay.set(completedDay, (completedByDay.get(completedDay) ?? 0) + 1);
    }
  }
  return daysBetween(window.start, window.end).map((date) => ({
    date,
    dayOfWeek: dayOfWeekOf(date),
    plannedCount: plannedByDay.get(date) ?? 0,
    completedCount: completedByDay.get(date) ?? 0,
  }));
}

/**
 * Per-project movement against the week's plan, with the stall age in days.
 * Stall age is measured from the last completed task or milestone in the
 * project, or from the project's creation when nothing has ever been completed.
 */
export function computeProjectMovement(
  projects: readonly ProjectLike[],
  tasks: readonly TaskLike[],
  milestones: readonly MilestoneLike[],
  window: ReviewWindow,
  today: string,
  timeZone: string
): ProjectMovementDto[] {
  const tasksByProject = new Map<string, TaskLike[]>();
  for (const task of tasks) {
    if (!task.projectId) continue;
    const bucket = tasksByProject.get(task.projectId) ?? [];
    bucket.push(task);
    tasksByProject.set(task.projectId, bucket);
  }

  const rows: ProjectMovementDto[] = projects
    .filter((project) => project.status !== 'ARCHIVED' && project.status !== 'DROPPED')
    .map((project) => {
      const projectTasks = tasksByProject.get(project.id) ?? [];
      const plannedTasks = projectTasks.filter(
        (task) => task.status !== 'CANCELLED' && isDueInWindow(task, window)
      );
      const doneTasks = plannedTasks.filter((task) => task.status === 'DONE');

      const completionDates: string[] = [];
      for (const task of projectTasks) {
        if (task.status === 'DONE' && task.completedAt) {
          completionDates.push(getLocalDateString(timeZone, new Date(task.completedAt)));
        }
      }
      let movedInWeek = doneTasks.length > 0;
      for (const milestone of milestones) {
        if (milestone.projectId !== project.id || !milestone.isCompleted) continue;
        const milestoneDate = getLocalDateString(timeZone, new Date(milestone.updatedAt));
        completionDates.push(milestoneDate);
        if (milestoneDate >= window.start && milestoneDate <= window.end) {
          movedInWeek = true;
        }
      }

      const lastActivity = completionDates.sort().at(-1) ?? null;
      const stallAnchor = lastActivity ?? getLocalDateString(timeZone, new Date(project.createdAt));
      const stallDays = Math.min(999, Math.max(0, calendarDayDiff(stallAnchor, today)));

      return {
        id: project.id,
        name: project.name,
        status: project.status as ProjectStatus,
        planned: plannedTasks.length,
        done: doneTasks.length,
        progressPercentage:
          plannedTasks.length > 0 ? Math.min(100, Math.round((doneTasks.length / plannedTasks.length) * 100)) : 0,
        stallDays,
        isStalled: !movedInWeek,
        lastActivityAt: lastActivity ? `${lastActivity}T00:00:00.000Z` : null,
      };
    });

  return rows.sort((a, b) => {
    if (a.isStalled !== b.isStalled) return a.isStalled ? 1 : -1;
    if (a.isStalled && b.isStalled) return b.stallDays - a.stallDays;
    if (b.progressPercentage !== a.progressPercentage) return b.progressPercentage - a.progressPercentage;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Items that slipped more than once inside the week. A slip is a due-date push
 * or a late completion. Items are grouped by recurring series so a daily task
 * that was late three times shows up once, with a count of three.
 */
export function computeSlips(
  tasks: readonly TaskLike[],
  dueDateChanges: readonly DueDateChangeLike[],
  window: ReviewWindow,
  timeZone: string,
  projectNameById: ReadonlyMap<string, string>
): SlippedItemDto[] {
  const bySeries = new Map<string, TaskLike[]>();
  for (const task of tasks) {
    const seriesId = task.parentTaskId ?? task.id;
    const bucket = bySeries.get(seriesId) ?? [];
    bucket.push(task);
    bySeries.set(seriesId, bucket);
  }

  const taskIdsBySeries = new Map<string, Set<string>>();
  for (const [seriesId, seriesTasks] of bySeries) {
    taskIdsBySeries.set(seriesId, new Set(seriesTasks.map((task) => task.id)));
  }

  const reschedulesBySeries = new Map<string, number>();
  for (const change of dueDateChanges) {
    // Only pushes count as slips; pulling a date earlier is the opposite.
    const pushedLater =
      change.toDueDate !== null && (change.fromDueDate === null || change.toDueDate > change.fromDueDate);
    if (!pushedLater) continue;
    const changeDate = getLocalDateString(timeZone, new Date(change.createdAt));
    if (changeDate < window.start || changeDate > window.end) continue;
    const seriesId = findSeriesForTask(change.taskId, bySeries, tasks);
    if (!seriesId) continue;
    reschedulesBySeries.set(seriesId, (reschedulesBySeries.get(seriesId) ?? 0) + 1);
  }

  const rows: SlippedItemDto[] = [];
  for (const [seriesId, seriesTasks] of bySeries) {
    const lateTasks = seriesTasks.filter(
      (task) => task.status === 'DONE' && isCompletedInWindow(task, window, timeZone) && isCompletedLate(task, timeZone)
    );
    const rescheduleCount = reschedulesBySeries.get(seriesId) ?? 0;
    const slipCount = lateTasks.length + rescheduleCount;
    if (slipCount < 2) continue;

    const representative = [...seriesTasks].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    rows.push({
      id: seriesId,
      title: representative.title,
      projectName: representative.projectId ? projectNameById.get(representative.projectId) ?? null : null,
      slipCount,
      rescheduleCount,
      lateCount: lateTasks.length,
    });
  }

  return rows.sort((a, b) => b.slipCount - a.slipCount || a.title.localeCompare(b.title));
}

function findSeriesForTask(
  taskId: string,
  bySeries: ReadonlyMap<string, TaskLike[]>,
  tasks: readonly TaskLike[]
): string | null {
  for (const [seriesId, seriesTasks] of bySeries) {
    if (seriesTasks.some((task) => task.id === taskId)) return seriesId;
  }
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return null;
  return task.parentTaskId ?? task.id;
}

/**
 * The three things to do next week. Deterministic: highest priority first, then
 * earliest due date, then oldest. A task already due in the next week keeps its
 * day; anything else is spread over Monday, Tuesday and Wednesday.
 */
export function pickNextWeek(
  tasks: readonly TaskLike[],
  nextWindow: ReviewWindow,
  projectNameById: ReadonlyMap<string, string>
): NextWeekItemDto[] {
  const candidates = tasks
    .filter((task) => task.status !== 'DONE' && task.status !== 'CANCELLED')
    .filter((task) => {
      if (!task.dueDate) return true;
      // Overdue, in the next week, or today: all fair game for next week's plan.
      return task.dueDate <= nextWindow.end;
    })
    .sort((a, b) => {
      const priorityDelta = (PRIORITY_ORDER[a.priority] ?? 2) - (PRIORITY_ORDER[b.priority] ?? 2);
      if (priorityDelta !== 0) return priorityDelta;
      const aDue = a.dueDate ?? '9999-12-31';
      const bDue = b.dueDate ?? '9999-12-31';
      if (aDue !== bDue) return aDue.localeCompare(bDue);
      return a.createdAt.localeCompare(b.createdAt);
    })
    .slice(0, 3);

  return candidates.map((task, index) => {
    const inNextWeek = task.dueDate && task.dueDate >= nextWindow.start && task.dueDate <= nextWindow.end;
    const date = inNextWeek ? (task.dueDate as string) : addCalendarDays(nextWindow.start, index);
    const slot = slotForDueTime(task.dueTime, index);
    return {
      rank: index + 1,
      taskId: task.id,
      title: task.title,
      projectName: task.projectId ? projectNameById.get(task.projectId) ?? null : null,
      date,
      dayOfWeek: dayOfWeekOf(date),
      slot,
      startTime: task.dueTime ?? SLOT_START_TIME[slot],
    };
  });
}

export function slotForDueTime(dueTime: string | null, fallbackIndex: number): ReviewSlot {
  if (dueTime) {
    const hour = Number(dueTime.split(':')[0]);
    if (hour < 12) return 'MORNING';
    if (hour < 18) return 'MIDDAY';
    return 'EVENING';
  }
  return SLOT_ORDER[fallbackIndex % SLOT_ORDER.length];
}

export { SLOT_START_TIME };
