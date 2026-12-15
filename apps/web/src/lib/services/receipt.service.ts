// Life OS — Day Receipt Service
// Standards: FR-HOME-001..006, NFR-SEC-003, ADR 0001 §8.1
//
// Builds the home receipt for one local day, and records the moment the day was
// stamped finished. The stamp is a single row per day, not a shift: nothing
// opens, nothing closes, and stamping again is idempotent.

import type { DayReceiptDto, ReceiptNextDayDto } from '@lifeos/contracts';
import { db } from '@lifeos/database';
import {
  addCalendarDays,
  getLocalDateString,
  getLocalDayInfo,
  localDayEndUtc,
  localDayStartUtc,
  resolveTimeZone,
} from '../timezone';
import { ServiceError } from './base.service';
import { computeGoalProgress } from './goals.service';
import {
  buildHabitLines,
  buildTaskLines,
  computeTally,
  type ReceiptHabitLike,
  type ReceiptTaskLike,
} from './receipt.logic';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** The goal a line serves, in the shape the hero prints. Null when there is none. */
function toReceiptGoal(
  goal:
    | {
        id: string;
        title: string;
        metricType: string;
        initialValue: unknown;
        currentValue: unknown;
        targetValue: unknown;
        milestones: { isCompleted: boolean }[];
        tasks: { id: string; status: string }[];
        projects: { tasks: { id: string; status: string }[] }[];
      }
    | null
): { id: string; title: string; progressPercentage: number; currentValue: number | null; targetValue: number | null } | null {
  if (!goal) return null;
  const toNumber = (value: unknown): number | null =>
    value !== null && value !== undefined ? Number(value) : null;
  return {
    id: goal.id,
    title: goal.title,
    progressPercentage: computeGoalProgress(goal),
    currentValue: toNumber(goal.currentValue),
    targetValue: toNumber(goal.targetValue),
  };
}

async function loadTimeZone(userId: string): Promise<string> {
  const preferences = await db.userPreferences.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  return resolveTimeZone(preferences?.timezone);
}

export class ReceiptService {
  static async getDayReceipt(
    userId: string,
    options: { date?: string | null; now?: Date } = {}
  ): Promise<DayReceiptDto> {
    if (options.date && !DATE_PATTERN.test(options.date)) {
      throw ServiceError.badRequest('date must be a YYYY-MM-DD date');
    }

    const timeZone = await loadTimeZone(userId);
    const now = options.now ?? new Date();
    const { dateStr: todayStr, dayOfWeek } = getLocalDayInfo(timeZone, now);
    const date = options.date ?? todayStr;
    const isToday = date === todayStr;
    const nextDate = addCalendarDays(date, 1);

    const [tasks, habits, receipt, nextDayTasks] = await Promise.all([
      db.task.findMany({
        where: {
          userId,
          status: { not: 'CANCELLED' },
          OR: [
            { dueDate: localDayStartUtc(date, timeZone) },
            {
              completedAt: {
                gte: localDayStartUtc(date, timeZone),
                lt: localDayEndUtc(date, timeZone),
              },
            },
            ...(isToday ? [{ isPinnedForToday: true }] : []),
          ],
        },
        include: {
          // The goal comes through the task's project first, and falls back to
          // the task's own goal. No invented links: both relations are real.
          goal: {
            select: {
              id: true,
              title: true,
              metricType: true,
              initialValue: true,
              currentValue: true,
              targetValue: true,
              milestones: { select: { isCompleted: true } },
              tasks: { select: { id: true, status: true } },
              projects: { select: { tasks: { select: { id: true, status: true } } } },
            },
          },
          project: {
            select: {
              id: true,
              name: true,
              goal: {
                select: {
                  id: true,
                  title: true,
                  metricType: true,
                  initialValue: true,
                  currentValue: true,
                  targetValue: true,
                  milestones: { select: { isCompleted: true } },
                  tasks: { select: { id: true, status: true } },
                  projects: { select: { tasks: { select: { id: true, status: true } } } },
                },
              },
            },
          },
        },
        orderBy: [{ dueTime: 'asc' }, { createdAt: 'asc' }],
      }),
      db.habitDefinition.findMany({
        where: { userId, isArchived: false, isPaused: false },
        include: {
          schedule: true,
          records: {
            where: {
              timestamp: {
                gte: localDayStartUtc(date, timeZone),
                lt: localDayEndUtc(date, timeZone),
              },
            },
          },
        },
      }),
      db.dayReceipt.findUnique({ where: { userId_date: { userId, date: new Date(`${date}T00:00:00.000Z`) } } }),
      db.task.findMany({
        where: { userId, dueDate: localDayStartUtc(nextDate, timeZone), status: { notIn: ['DONE', 'CANCELLED'] } },
        select: { id: true, dueTime: true },
      }),
    ]);

    const taskLikes: ReceiptTaskLike[] = tasks.map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      projectId: task.projectId ?? null,
      projectName: task.project?.name ?? null,
      goal: toReceiptGoal(task.project?.goal ?? task.goal ?? null),
      dueDate: task.dueDate ? task.dueDate.toISOString().slice(0, 10) : null,
      dueTime: task.dueTime ?? null,
      completedAt: task.completedAt ? task.completedAt.toISOString() : null,
      estimatedMinutes: task.estimatedMinutes ?? null,
      isPinnedForToday: task.isPinnedForToday,
      createdAt: task.createdAt.toISOString(),
    }));

    const habitLikes: ReceiptHabitLike[] = habits
      .filter((habit) => habitScheduledOn(habit, dayOfWeek, isToday))
      .map((habit) => ({
        id: habit.id,
        title: habit.title,
        isDone: habit.records.some((record) =>
          ['REGULAR_COMPLETION', 'RESISTED_TRIGGER', 'COMPLETED_REPLACEMENT'].includes(record.recordType)
        ),
        dueTime: null,
      }));

    const lines = [...buildTaskLines(taskLikes, date, timeZone, isToday), ...buildHabitLines(habitLikes)];
    const projectIdsMoved = tasks
      .filter((task) => task.status === 'DONE' && task.projectId)
      .map((task) => task.projectId as string);

    const nextDay: ReceiptNextDayDto = {
      date: nextDate,
      readyCount: nextDayTasks.length,
      firstDueTime:
        nextDayTasks
          .map((task) => task.dueTime)
          .filter((time): time is string => Boolean(time))
          .sort()[0] ?? null,
    };

    return {
      date,
      timezone: timeZone,
      lines,
      closedCount: lines.filter((line) => line.isDone).length,
      totalCount: lines.length,
      dayEndsAt: localDayEndUtc(date, timeZone).toISOString(),
      isClosed: Boolean(receipt),
      closedAt: receipt ? receipt.closedAt.toISOString() : null,
      tally: computeTally(lines, projectIdsMoved),
      nextDay,
    };
  }

  /** Stamps the day as finished. Idempotent: stamping twice keeps the first time. */
  static async closeDay(userId: string, options: { date?: string | null; now?: Date } = {}): Promise<DayReceiptDto> {
    const timeZone = await loadTimeZone(userId);
    const now = options.now ?? new Date();
    const date = options.date ?? getLocalDateString(timeZone, now);
    if (!DATE_PATTERN.test(date)) {
      throw ServiceError.badRequest('date must be a YYYY-MM-DD date');
    }

    await db.dayReceipt.upsert({
      where: { userId_date: { userId, date: new Date(`${date}T00:00:00.000Z`) } },
      create: { userId, date: new Date(`${date}T00:00:00.000Z`), closedAt: now },
      update: {},
    });

    return ReceiptService.getDayReceipt(userId, { date, now });
  }

  /** Undoes the stamp, so the day is open on the receipt again. */
  static async reopenDay(userId: string, options: { date?: string | null; now?: Date } = {}): Promise<DayReceiptDto> {
    const timeZone = await loadTimeZone(userId);
    const now = options.now ?? new Date();
    const date = options.date ?? getLocalDateString(timeZone, now);
    if (!DATE_PATTERN.test(date)) {
      throw ServiceError.badRequest('date must be a YYYY-MM-DD date');
    }

    await db.dayReceipt.deleteMany({ where: { userId, date: new Date(`${date}T00:00:00.000Z`) } });
    return ReceiptService.getDayReceipt(userId, { date, now });
  }
}

function habitScheduledOn(
  habit: { schedule: { frequency: string; targetDaysOfWeek: number[] } | null },
  dayOfWeek: number,
  isToday: boolean
): boolean {
  if (!habit.schedule) return true;
  if (habit.schedule.frequency === 'DAILY') return true;
  if (habit.schedule.frequency === 'SPECIFIC_DAYS') {
    return (habit.schedule.targetDaysOfWeek ?? []).includes(dayOfWeek);
  }
  // TARGET_COUNT_PER_WEEK habits only appear on today's receipt, where they can be logged.
  return isToday;
}
