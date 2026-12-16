// Life OS — Home & Daily Planning Aggregation Service
// Standards: FR-HOME-001 through FR-HOME-005, NFR-SEC-003, ADR 0001 §8.1

import {
  type DailyPlanningSnapshotDto,
  type HabitWithScheduleDto,
  type TaskDto,
  type UpcomingDeadlineItemDto,
} from '@lifeos/contracts';
import { db, type Task, type ChecklistItem } from '@lifeos/database';
import { serializeHabitWithSchedule, type HabitWithRelations } from './habits.service';
import { getLocalDateString, getLocalDayInfo, localDateStartUtc, resolveTimeZone } from '../timezone';

function serializeTask(t: Task & { checklist?: ChecklistItem[] }): TaskDto {
  return {
    id: t.id,
    userId: t.userId,
    title: t.title,
    description: t.description ?? null,
    priority: t.priority as TaskDto['priority'],
    status: t.status as TaskDto['status'],
    dueDate: t.dueDate ? (t.dueDate instanceof Date ? t.dueDate.toISOString().slice(0, 10) : String(t.dueDate).slice(0, 10)) : null,
    dueTime: t.dueTime ?? null,
    timezone: t.timezone ?? null,
    projectId: t.projectId ?? null,
    goalId: t.goalId ?? null,
    parentTaskId: t.parentTaskId ?? null,
    recurrenceRule: (t.recurrenceRule as unknown as TaskDto['recurrenceRule']) ?? null,
    checklist: (t.checklist ?? []).map((c: ChecklistItem) => ({
      id: c.id,
      title: c.title,
      isCompleted: c.isCompleted,
      order: c.order,
    })),
    estimatedMinutes: t.estimatedMinutes ?? null,
    isPinnedForToday: t.isPinnedForToday ?? false,
    completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

export class HomeService {
  static async getDailySnapshot(
    userId: string,
    targetDate: Date = new Date()
  ): Promise<DailyPlanningSnapshotDto> {
    // The day boundary follows the user's stored timezone, not the server's UTC day.
    const preferences = await db.userPreferences.findUnique({
      where: { userId },
      select: { timezone: true },
    });
    const timeZone = resolveTimeZone(preferences?.timezone);
    const { dateStr: todayStr, dayOfWeek } = getLocalDayInfo(timeZone, targetDate);
    const todayStart = localDateStartUtc(todayStr);
    const sevenDaysLater = new Date(todayStart.getTime() + 7 * 24 * 60 * 60 * 1000);

    // 1. Priorities (due today or pinned, max 5)
    const prioritiesData = await db.task.findMany({
      where: {
        userId,
        status: { notIn: ['DONE', 'CANCELLED'] },
        OR: [
          { isPinnedForToday: true },
          { dueDate: todayStart },
        ],
      },
      include: { checklist: true },
      orderBy: [{ isPinnedForToday: 'desc' }, { priority: 'asc' }, { dueDate: 'asc' }],
      take: 5,
    });
    const priorities = prioritiesData.map(serializeTask);

    // 2. Overdue tasks (due before today, not done)
    const overdueData = await db.task.findMany({
      where: {
        userId,
        dueDate: { lt: todayStart },
        status: { notIn: ['DONE', 'CANCELLED'] },
      },
      include: { checklist: true },
      orderBy: [{ dueDate: 'asc' }, { priority: 'asc' }],
      take: 20,
    });
    const overdueTasks = overdueData.map(serializeTask);

    // 3. Upcoming Deadlines 7-day feed (FR-HOME-002)
    const [upcomingTasks, upcomingProjects, upcomingGoals] = await Promise.all([
      db.task.findMany({
        where: {
          userId,
          dueDate: { gte: todayStart, lte: sevenDaysLater },
          status: { notIn: ['DONE', 'CANCELLED'] },
        },
        select: { id: true, title: true, dueDate: true, priority: true, status: true },
        take: 15,
      }),
      db.project.findMany({
        where: {
          userId,
          targetDate: { gte: todayStart, lte: sevenDaysLater },
          status: { notIn: ['COMPLETED', 'ARCHIVED'] },
        },
        select: { id: true, name: true, targetDate: true, status: true },
        take: 10,
      }),
      db.goal.findMany({
        where: {
          userId,
          targetDate: { gte: todayStart, lte: sevenDaysLater },
          status: { notIn: ['COMPLETED', 'ARCHIVED'] },
        },
        select: { id: true, title: true, targetDate: true, status: true },
        take: 10,
      }),
    ]);

    const upcomingDeadlines: UpcomingDeadlineItemDto[] = [
      ...upcomingTasks.map((t) => ({
        id: t.id,
        title: t.title,
        type: 'TASK' as const,
        dueDate: t.dueDate ? (t.dueDate instanceof Date ? t.dueDate.toISOString().slice(0, 10) : String(t.dueDate).slice(0, 10)) : todayStr,
        priority: t.priority,
        status: t.status,
      })),
      ...upcomingProjects.map((p) => ({
        id: p.id,
        title: p.name,
        type: 'PROJECT' as const,
        dueDate: p.targetDate ? (p.targetDate instanceof Date ? p.targetDate.toISOString().slice(0, 10) : String(p.targetDate).slice(0, 10)) : todayStr,
        priority: null,
        status: p.status,
      })),
      ...upcomingGoals.map((g) => ({
        id: g.id,
        title: g.title,
        type: 'GOAL' as const,
        dueDate: g.targetDate ? (g.targetDate instanceof Date ? g.targetDate.toISOString().slice(0, 10) : String(g.targetDate).slice(0, 10)) : todayStr,
        priority: null,
        status: g.status,
      })),
    ].sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    // 4. Task progress today
    const totalTodayTasks = await db.task.count({
      where: {
        userId,
        status: { notIn: ['DONE', 'CANCELLED'] },
        OR: [{ isPinnedForToday: true }, { dueDate: todayStart }],
      },
    });

    const completedTodayTasks = await db.task.count({
      where: {
        userId,
        status: 'DONE',
        OR: [{ isPinnedForToday: true }, { dueDate: todayStart }],
      },
    });

    // 5. Habits scheduled for today & pending check-ins
    const activeHabits = await db.habitDefinition.findMany({
      where: {
        userId,
        isArchived: false,
        isPaused: false,
      },
      include: {
        schedule: true,
        replacementHabit: { select: { id: true, title: true } },
        records: {
          orderBy: { timestamp: 'desc' },
          take: 30,
        },
      },
    });

    const scheduledHabitsToday: HabitWithRelations[] = [];
    const pendingHabits: HabitWithScheduleDto[] = [];
    let completedHabitsCount = 0;

    for (const h of activeHabits) {
      const schedule = h.schedule;
      let isScheduledToday = false;

      if (!schedule || schedule.frequency === 'DAILY') {
        isScheduledToday = true;
      } else if (schedule.frequency === 'SPECIFIC_DAYS') {
        isScheduledToday = (schedule.targetDaysOfWeek ?? []).includes(dayOfWeek);
      } else if (schedule.frequency === 'TARGET_COUNT_PER_WEEK') {
        isScheduledToday = true;
      }

      if (isScheduledToday) {
        scheduledHabitsToday.push(h);

        // Check if completed today
        const completedRecord = h.records.find((r) => {
          const rDateStr = getLocalDateString(timeZone, new Date(r.timestamp));
          return (
            rDateStr === todayStr &&
            (r.recordType === 'REGULAR_COMPLETION' ||
              r.recordType === 'RESISTED_TRIGGER' ||
              r.recordType === 'COMPLETED_REPLACEMENT')
          );
        });

        if (completedRecord) {
          completedHabitsCount++;
        } else {
          pendingHabits.push(serializeHabitWithSchedule(h, timeZone));
        }
      }
    }

    const totalHabitsCount = scheduledHabitsToday.length;

    // Daily progress percentage calculation
    const totalScheduled = totalTodayTasks + totalHabitsCount;
    const totalCompleted = completedTodayTasks + completedHabitsCount;
    const dailyProgressPercentage =
      totalScheduled > 0 ? Math.min(100, Math.round((totalCompleted / totalScheduled) * 100)) : 0;

    return {
      date: todayStr,
      priorities,
      overdueTasks,
      pendingHabits,
      upcomingDeadlines,
      completedTasksCount: completedTodayTasks,
      totalTasksCount: totalTodayTasks,
      completedHabitsCount,
      totalHabitsCount,
      dailyProgressPercentage,
    };
  }
}
