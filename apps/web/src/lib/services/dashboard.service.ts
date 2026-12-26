// Life OS — Home Dashboard Service
// Standards: FR-HOME-001..006, NFR-SEC-003, AGENTS.md §2.1
//
// The home screen prints one payload. Every number here is computed from the
// user's own rows: nothing is seeded, nothing is estimated, and a figure the
// model cannot supply comes back null so the screen can print «—» instead of a
// placeholder. The receipt itself stays owned by ReceiptService.

import type {
  DayReceiptDto,
  HomeDashboardDto,
  HomeFinanceDto,
  HomeOverviewDto,
  HomeNoteItemDto,
  HomeProjectItemDto,
  HomeStreakDto,
  HomeTaskItemDto,
  HomeUpcomingItemDto,
  HomeWeekDto,
} from '@lifeos/contracts';
import { calculateProjectProgress, formatCentsToDecimal, parseToCents } from '@lifeos/contracts';
import { db } from '@lifeos/database';
import {
  addCalendarDays,
  getLocalDateString,
  getLocalDayInfo,
  localDayEndUtc,
  localDayStartUtc,
  FALLBACK_TIME_ZONE,
} from '../timezone';
import { ReceiptService } from './receipt.service';
import { computeGoalProgress } from './goals.service';
import { weekWindowFor } from './review.logic';
import { ConnectedService } from './connected.service';

const TASK_OPEN_STATUSES = ['TODO', 'IN_PROGRESS'] as const;

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

/** A `@db.Date` column holds a calendar day, so a bound on it is that day. */
function dateOnly(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

export class HomeDashboardService {
  static async getDashboard(
    userId: string,
    timeZone: string = FALLBACK_TIME_ZONE,
    now: Date = new Date()
  ): Promise<HomeDashboardDto> {
    const today = getLocalDateString(timeZone, now);
    const { dayOfWeek } = getLocalDayInfo(timeZone, now);

    const [user, preferences, receipt, goalRows, projectRows, habitRows, finance] = await Promise.all([
      db.user.findUnique({ where: { id: userId }, select: { name: true, email: true } }),
      db.userPreferences.findUnique({ where: { userId }, select: { weekStartsOn: true, defaultCurrency: true } }),
      ReceiptService.getDayReceipt(userId, { date: null, now }, timeZone),
      db.goal.findMany({
        where: { userId, status: 'ACTIVE' },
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
      }),
      db.project.findMany({
        where: { userId, status: 'ACTIVE' },
        select: {
          id: true,
          name: true,
          updatedAt: true,
          tasks: { select: { status: true } },
          milestones: { select: { isCompleted: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      db.habitDefinition.findMany({
        where: { userId, isArchived: false, isPaused: false },
        select: {
          id: true,
          schedule: { select: { frequency: true, targetDaysOfWeek: true } },
          records: {
            // Thirty days, not seven: the habits card reads the last week and
            // the streak card reads back far enough to find the run's start.
            where: { timestamp: { gte: localDayStartUtc(addCalendarDays(today, -29), timeZone) } },
            select: { timestamp: true, recordType: true },
          },
        },
      }),
      HomeDashboardService.getFinance(userId, today),
    ]);

    const weekStartsOn = preferences?.weekStartsOn ?? 6;

    const noteRows = await db.note.findMany({
      where: { userId },
      select: { id: true, title: true, tags: true, content: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 3,
    });

    const notes: HomeNoteItemDto[] = noteRows.map((note) => ({
      id: note.id,
      title: note.title,
      updatedAt: note.updatedAt.toISOString(),
      tag: note.tags.length > 0 ? note.tags[0] : null,
      snippet: note.content.replace(/\s+/g, ' ').trim().slice(0, 60),
    }));

    // ---- Tasks: today's open lines plus anything already overdue -----------
    const overdueTasks = await db.task.findMany({
      where: {
        userId,
        status: { in: [...TASK_OPEN_STATUSES] },
        dueDate: { lt: dateOnly(today) },
      },
      select: { id: true, title: true, dueDate: true, dueTime: true, project: { select: { name: true } } },
      orderBy: [{ dueDate: 'asc' }, { dueTime: 'asc' }],
      take: 5,
    });

    const openTasks: HomeTaskItemDto[] = [
      ...overdueTasks.map<HomeTaskItemDto>((task) => ({
        id: task.id,
        title: task.title,
        projectName: task.project?.name ?? null,
        dueTime: task.dueTime,
        isOverdue: true,
        isDueToday: false,
      })),
      ...receipt.lines
        .filter((line) => line.kind === 'TASK' && !line.isDone)
        .filter((line) => !overdueTasks.some((task) => task.id === line.id))
        .map<HomeTaskItemDto>((line) => ({
          id: line.id,
          title: line.title,
          projectName: line.projectName,
          dueTime: line.dueTime,
          isOverdue: false,
          isDueToday: true,
        })),
    ];

    // ---- Overview ----------------------------------------------------------
    const goalsProgress =
      goalRows.length > 0
        ? round(
            goalRows.reduce((sum, goal) => sum + computeGoalProgress(goal), 0) / goalRows.length
          )
        : null;

    const overview: HomeOverviewDto = {
      activeProjects: projectRows.length,
      goalsProgress,
      ...HomeDashboardService.getHabitAdherence(habitRows, today, timeZone, dayOfWeek),
      balance: finance.net,
      balanceCurrency: finance.currency,
    };

    // ---- Projects ----------------------------------------------------------
    const projects: HomeProjectItemDto[] = projectRows
      .map((project) => {
        const total = project.tasks.length;
        const measured = total > 0 || project.milestones.length > 0;
        return {
          id: project.id,
          name: project.name,
          progressPercentage: measured
            ? calculateProjectProgress(
                project.tasks.filter((task) => task.status === 'DONE').length,
                total,
                project.milestones
              )
            : null,
        };
      })
      .sort((a, b) => (b.progressPercentage ?? -1) - (a.progressPercentage ?? -1))
      .slice(0, 3);

    // ---- Upcoming ----------------------------------------------------------
    const upcomingEnd = addCalendarDays(today, 14);
    const [upcomingTasks, upcomingProjects, upcomingGoals] = await Promise.all([
      db.task.findMany({
        where: {
          userId,
          status: { in: [...TASK_OPEN_STATUSES] },
          dueDate: { gt: dateOnly(today), lte: dateOnly(upcomingEnd) },
        },
        select: { id: true, title: true, dueDate: true, dueTime: true },
        orderBy: [{ dueDate: 'asc' }, { dueTime: 'asc' }],
        take: 6,
      }),
      db.project.findMany({
        where: { userId, status: 'ACTIVE', targetDate: { gt: new Date(`${today}T00:00:00Z`) } },
        select: { id: true, name: true, targetDate: true },
        orderBy: { targetDate: 'asc' },
        take: 3,
      }),
      db.goal.findMany({
        where: { userId, status: 'ACTIVE', targetDate: { gt: new Date(`${today}T00:00:00Z`) } },
        select: { id: true, title: true, targetDate: true },
        orderBy: { targetDate: 'asc' },
        take: 3,
      }),
    ]);

    const dateString = (value: Date | string | null): string | null =>
      value ? (value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10)) : null;

    const upcoming: HomeUpcomingItemDto[] = [
      ...upcomingTasks.map<HomeUpcomingItemDto>((task) => ({
        id: task.id,
        title: task.title,
        kind: 'TASK',
        dueDate: dateString(task.dueDate) ?? today,
        dueTime: task.dueTime,
      })),
      ...upcomingProjects.map<HomeUpcomingItemDto>((project) => ({
        id: project.id,
        title: project.name,
        kind: 'PROJECT',
        dueDate: dateString(project.targetDate) ?? today,
        dueTime: null,
      })),
      ...upcomingGoals.map<HomeUpcomingItemDto>((goal) => ({
        id: goal.id,
        title: goal.title,
        kind: 'GOAL',
        dueDate: dateString(goal.targetDate) ?? today,
        dueTime: null,
      })),
    ]
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 3);

    // ---- Week: this week's completions against the week before -------------
    const thisWeek = weekWindowFor(today, weekStartsOn);
    // Compared like with like. Against the whole of last week, Monday morning
    // is always -100%: one day of work against seven. The baseline is the
    // same span of last week - the same number of days, starting on the same
    // weekday - so the number means something on a Tuesday as well as a
    // Sunday.
    const elapsedDays = Math.max(
      1,
      Math.round(
        (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${thisWeek.start}T00:00:00Z`)) / 86_400_000
      ) + 1
    );
    const lastWeek = {
      start: addCalendarDays(thisWeek.start, -7),
      end: addCalendarDays(thisWeek.start, -7 + elapsedDays - 1),
    };
    const [doneLastWeek] = await Promise.all([
      db.task.count({
        where: {
          userId,
          status: 'DONE',
          completedAt: {
            gte: localDayStartUtc(lastWeek.start, timeZone),
            lte: localDayEndUtc(lastWeek.end, timeZone),
          },
        },
      }),
    ]);

    const week: HomeWeekDto = {
      days: receipt.week.days.map((day) => ({
        date: day.date,
        dayOfWeek: day.dayOfWeek,
        openCount: day.openCount,
        isToday: day.isToday,
      })),
      doneThisWeek: receipt.week.doneThisWeek,
      doneLastWeek,
      deltaPercentage:
        doneLastWeek > 0 ? Math.round(((receipt.week.doneThisWeek - doneLastWeek) / doneLastWeek) * 100) : null,
    };

    const [financeByCurrency, inboxCount, organize, recent] = await Promise.all([
      ConnectedService.currencyTotals(userId, {
        date: { gte: dateOnly(`${today.slice(0, 7)}-01`), lte: dateOnly(today) },
      }),
      ConnectedService.inboxCount(userId),
      ConnectedService.organizeSuggestions(userId).catch(() => ({ total: 0, groups: [] })),
      ConnectedService.recent(userId, 6),
    ]);

    return {
      greetingName: user?.name ?? null,
      date: today,
      timezone: timeZone,
      nowIso: now.toISOString(),
      receipt,
      openTasks,
      overdueCount: overdueTasks.length,
      overview,
      finance,
      projects,
      upcoming,
      week,
      notes,
      streak: HomeDashboardService.getStreak(habitRows, today, timeZone),
      financeByCurrency,
      inboxCount,
      organizeCount: organize.total,
      recentActivity: recent.items.map((i) => ({
        type: i.type, id: i.id, title: i.title, updatedAt: i.updatedAt ?? now.toISOString(),
      })),
    };
  }

  /**
   * The run of days, ending today or yesterday, on which at least one habit was
   * checked in. Today does not break a streak that is still unbroken: a day only
   * counts against the run once it is over.
   */
  private static getStreak(
    habits: readonly {
      records: readonly { timestamp: Date; recordType: string }[];
    }[],
    today: string,
    timeZone: string
  ): HomeStreakDto {
    const perDay = new Map<string, number>();
    for (const habit of habits) {
      for (const record of habit.records) {
        if (record.recordType !== 'REGULAR_COMPLETION') continue;
        const date = getLocalDateString(timeZone, new Date(record.timestamp));
        perDay.set(date, (perDay.get(date) ?? 0) + 1);
      }
    }

    let days = 0;
    let offset = perDay.has(today) ? 0 : 1;
    for (; offset < 30; offset += 1) {
      if (!perDay.has(addCalendarDays(today, -offset))) break;
      days += 1;
    }

    const series: number[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      series.push(perDay.get(addCalendarDays(today, -i)) ?? 0);
    }

    return { days, series };
  }

  /**
   * Habit adherence over the last seven days: check-ins against the days each
   * habit asked for. A habit with no schedule asks for nothing and is skipped.
   */
  private static getHabitAdherence(
    habits: readonly {
      id: string;
      schedule: { frequency: string; targetDaysOfWeek: number[] } | null;
      records: readonly { timestamp: Date; recordType: string }[];
    }[],
    today: string,
    timeZone: string,
    todayDayOfWeek: number
  ): Pick<HomeOverviewDto, 'habitsAdherence' | 'habitsCheckIns' | 'habitsSeries'> {
    let expected = 0;
    let done = 0;
    // One count per day, oldest first: the habits card's area chart.
    const perDay = new Array<number>(7).fill(0);

    for (const habit of habits) {
      if (!habit.schedule) continue;
      const completedDays = new Set(
        habit.records
          .filter((record) => record.recordType === 'REGULAR_COMPLETION')
          .map((record) => getLocalDateString(timeZone, new Date(record.timestamp)))
      );
      for (let offset = 0; offset < 7; offset += 1) {
        const date = addCalendarDays(today, -offset);
        const dayOfWeek = ((todayDayOfWeek - offset) % 7 + 7) % 7;
        const scheduled =
          habit.schedule.frequency === 'DAILY' ||
          habit.schedule.targetDaysOfWeek.includes(dayOfWeek);
        if (!scheduled) continue;
        expected += 1;
        if (completedDays.has(date)) {
          done += 1;
          perDay[6 - offset] += 1;
        }
      }
    }

    if (expected === 0) {
      return { habitsAdherence: null, habitsCheckIns: 0, habitsSeries: [] };
    }
    return {
      habitsAdherence: Math.round((done / expected) * 100),
      habitsCheckIns: done,
      habitsSeries: perDay,
    };
  }

  /** This month's money, and the daily running net the sparkline draws. */
  private static async getFinance(userId: string, today: string): Promise<HomeFinanceDto> {
    const preferences = await db.userPreferences.findUnique({
      where: { userId },
      select: { defaultCurrency: true },
    });
    const currency = preferences?.defaultCurrency ?? 'USD';
    const monthStart = `${today.slice(0, 7)}-01`;
    const dayCount = Number(today.slice(8, 10));
    // The same stretch of last month, so the change chip compares like with like.
    const previousMonthStart = (() => {
      const date = new Date(`${monthStart}T00:00:00Z`);
      date.setUTCMonth(date.getUTCMonth() - 1);
      return date.toISOString().slice(0, 10);
    })();
    const previousMonthEnd = (() => {
      const date = new Date(`${previousMonthStart}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + dayCount - 1);
      return date.toISOString().slice(0, 10);
    })();

    const [transactions, budgets, previousTransactions] = await Promise.all([
      db.transaction.findMany({
        where: {
          userId,
          currency,
          date: { gte: dateOnly(monthStart), lte: dateOnly(today) },
        },
        select: { date: true, amount: true, type: true },
        orderBy: { date: 'asc' },
      }),
      db.budget.findMany({
        where: { userId, currency, month: today.slice(0, 7) },
        select: { amount: true },
      }),
      db.transaction.findMany({
        where: {
          userId,
          currency,
          date: { gte: dateOnly(previousMonthStart), lte: dateOnly(previousMonthEnd) },
        },
        select: { amount: true, type: true },
      }),
    ]);

    // Exact money: BigInt cents throughout; floats only for chart points
    // and the change percentage (display ratios, never stored amounts).
    const daysInMonthSoFar = Number(today.slice(8, 10));
    const series: number[] = [];
    let runningSpendCents = 0n;
    let incomeCents = 0n;
    let expenseCents = 0n;

    for (let day = 1; day <= daysInMonthSoFar; day += 1) {
      const date = `${today.slice(0, 7)}-${String(day).padStart(2, '0')}`;
      for (const transaction of transactions) {
        const transactionDate =
          transaction.date instanceof Date
            ? transaction.date.toISOString().slice(0, 10)
            : String(transaction.date).slice(0, 10);
        if (transactionDate !== date) continue;
        const cents = parseToCents(transaction.amount.toFixed(2));
        if (transaction.type === 'INCOME') incomeCents += cents;
        else { expenseCents += cents; runningSpendCents += cents; }
      }
      series.push(Number(runningSpendCents) / 100);
    }

    const budgetCeilingCents = budgets.reduce((sum, b) => sum + parseToCents(b.amount.toFixed(2)), 0n);
    const previousNetCents = previousTransactions.reduce(
      (sum, t) => sum + (t.type === 'INCOME' ? 1n : -1n) * parseToCents(t.amount.toFixed(2)), 0n);
    const netCents = incomeCents - expenseCents;
    const changePercentage =
      previousTransactions.length > 0 && previousNetCents !== 0n && transactions.length > 0
        ? Math.round((Number(netCents - previousNetCents) / Math.abs(Number(previousNetCents))) * 100)
        : null;

    return {
      currency,
      income: transactions.some((t) => t.type === 'INCOME') ? formatCentsToDecimal(incomeCents) : null,
      expense: transactions.some((t) => t.type !== 'INCOME') ? formatCentsToDecimal(expenseCents) : null,
      net: transactions.length > 0 ? formatCentsToDecimal(netCents) : null,
      series: transactions.length > 0 ? series : [],
      budgetCeiling: budgets.length > 0 ? formatCentsToDecimal(budgetCeilingCents) : null,
      withinBudget: budgets.length > 0 ? expenseCents <= budgetCeilingCents : null,
      changePercentage,
    };
  }
}

export type { DayReceiptDto };
