// Life OS — Weekly Review Service
// Standards: FR-HOME-006 (weekly review), FR-PROJ-005, NFR-SEC-003, ADR 0001 §8.1
//
// Loads the week's rows and hands them to the pure calculations in
// review.logic.ts. The review answers four questions with real data:
// what got done, what slipped more than once, which project stopped moving,
// and what the next week's three items are.

import type { WeeklyReviewDto } from '@lifeos/contracts';
import { db } from '@lifeos/database';
import {
  addCalendarDays,
  calendarDayDiff,
  getLocalDateString,
  localDateStartUtc,
  localDayEndUtc,
  localDayStartUtc,
  FALLBACK_TIME_ZONE,
} from '../timezone';
import { ServiceError } from './base.service';
import {
  computeActual,
  computeDays,
  computeProjectMovement,
  computeSlips,
  isDueInWindow,
  pickNextWeek,
  weekWindowFor,
  type DueDateChangeLike,
  type MilestoneLike,
  type ProjectLike,
  type TaskLike,
} from './review.logic';

function toDateString(value: Date | string | null): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function toIsoString(value: Date | string | null): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export class WeeklyReviewService {
  static async getWeeklyReview(
    userId: string,
    options: { weekStart?: string | null; now?: Date } = {},
    timeZone: string = FALLBACK_TIME_ZONE
  ): Promise<WeeklyReviewDto> {
    const preferences = await db.userPreferences.findUnique({
      where: { userId },
      select: { weekStartsOn: true },
    });
    const weekStartsOn = preferences?.weekStartsOn ?? 1;
    const now = options.now ?? new Date();
    const today = getLocalDateString(timeZone, now);

    if (options.weekStart && !/^\d{4}-\d{2}-\d{2}$/.test(options.weekStart)) {
      throw ServiceError.badRequest('weekStart must be a YYYY-MM-DD date');
    }
    const window = weekWindowFor(options.weekStart ?? today, weekStartsOn);
    const nextWindow = {
      start: addCalendarDays(window.end, 1),
      end: addCalendarDays(window.end, 7),
    };

    // Instants for anything timestamped (completedAt, due-date changes), and
    // plain calendar dates for Task.dueDate, which is a date column stored at
    // UTC midnight: comparing it to the instant the local day begins shifted the
    // window a day early for every zone east of UTC.
    const windowStartUtc = localDayStartUtc(window.start, timeZone);
    const windowEndUtc = localDayEndUtc(window.end, timeZone);
    const windowStartDate = localDateStartUtc(window.start);
    const windowEndDate = localDateStartUtc(window.end);

    const [projects, tasks, milestones, dueDateChanges] = await Promise.all([
      db.project.findMany({
        where: { userId },
        select: { id: true, name: true, status: true, createdAt: true },
      }),
      db.task.findMany({
        where: {
          userId,
          OR: [
            { dueDate: { gte: windowStartDate, lte: windowEndDate } },
            { completedAt: { gte: windowStartUtc, lt: windowEndUtc } },
            // Open work feeds next week's three items.
            { status: { notIn: ['DONE', 'CANCELLED'] } },
          ],
        },
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          dueDate: true,
          dueTime: true,
          completedAt: true,
          projectId: true,
          parentTaskId: true,
          createdAt: true,
        },
      }),
      db.projectMilestone.findMany({
        where: { project: { userId }, isCompleted: true },
        select: { projectId: true, isCompleted: true, updatedAt: true },
      }),
      db.taskDueDateChange.findMany({
        where: { userId, createdAt: { gte: windowStartUtc, lt: windowEndUtc } },
        select: { taskId: true, fromDueDate: true, toDueDate: true, createdAt: true },
      }),
    ]);

    const taskLikes: TaskLike[] = tasks.map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      dueDate: toDateString(task.dueDate),
      dueTime: task.dueTime ?? null,
      completedAt: toIsoString(task.completedAt),
      projectId: task.projectId ?? null,
      parentTaskId: task.parentTaskId ?? null,
      createdAt: task.createdAt.toISOString(),
    }));

    const projectLikes: ProjectLike[] = projects.map((project) => ({
      id: project.id,
      name: project.name,
      status: project.status,
      createdAt: project.createdAt.toISOString(),
    }));

    const milestoneLikes: MilestoneLike[] = milestones.map((milestone) => ({
      projectId: milestone.projectId,
      isCompleted: milestone.isCompleted,
      updatedAt: milestone.updatedAt.toISOString(),
    }));

    const changeLikes: DueDateChangeLike[] = dueDateChanges.map((change) => ({
      taskId: change.taskId,
      fromDueDate: toDateString(change.fromDueDate),
      toDueDate: toDateString(change.toDueDate),
      createdAt: change.createdAt.toISOString(),
    }));

    const projectNameById = new Map(projectLikes.map((project) => [project.id, project.name]));

    const days = computeDays(taskLikes, window, timeZone);
    const unassignedTasks = taskLikes.filter(
      (task) => !task.projectId && task.status !== 'CANCELLED' && isDueInWindow(task, window)
    );
    const unassigned = unassignedTasks.length
      ? {
          planned: unassignedTasks.length,
          done: unassignedTasks.filter((task) => task.status === 'DONE').length,
        }
      : null;
    const actual = computeActual(taskLikes, window, timeZone);
    const projectsMovement = computeProjectMovement(
      projectLikes,
      taskLikes,
      milestoneLikes,
      window,
      today,
      timeZone
    );
    const slipped = computeSlips(taskLikes, changeLikes, window, timeZone, projectNameById);
    const nextWeek = pickNextWeek(taskLikes, nextWindow, projectNameById);

    return {
      weekStart: window.start,
      weekEnd: window.end,
      timezone: timeZone,
      days,
      actual,
      daysClosed: days.filter((day) => day.completedCount > 0).length,
      daysInWeek: calendarDayDiff(window.start, window.end) + 1,
      projects: projectsMovement,
      unassigned,
      slipped,
      nextWeek,
      nextWeekStart: nextWindow.start,
      nextWeekEnd: nextWindow.end,
    };
  }
}
