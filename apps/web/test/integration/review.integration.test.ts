// Life OS — Weekly review and day receipt against real PostgreSQL (integration)
// Standards: FR-HOME-006, AGENTS.md §6.5 (disposable local database only)

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { db } from '@lifeos/database';
import { assertSafeDisposableDatabaseUrl } from '../../../../packages/database/test/integration/safety-guard';
import { WeeklyReviewService } from '../../src/lib/services/review.service';
import { ReceiptService } from '../../src/lib/services/receipt.service';

const USER_ID = 'usr-review-integration-0001';
const TZ = 'Africa/Cairo';

async function seed() {
  await db.userPreferences.deleteMany({ where: { userId: USER_ID } });
  await db.task.deleteMany({ where: { userId: USER_ID } });
  await db.project.deleteMany({ where: { userId: USER_ID } });
  await db.dayReceipt.deleteMany({ where: { userId: USER_ID } });
  await db.user.deleteMany({ where: { id: USER_ID } });

  await db.user.create({
    data: {
      id: USER_ID,
      email: 'review.integration@lifeos.local',
      passwordHash: 'x',
      preferences: {
        create: { timezone: TZ, weekStartsOn: 1, locale: 'ar', theme: 'DARK' },
      },
    },
  });

  const work = await db.project.create({
    data: { userId: USER_ID, name: 'Work', status: 'ACTIVE' },
  });
  const stalled = await db.project.create({
    data: { userId: USER_ID, name: 'LifeOS', status: 'ACTIVE', createdAt: new Date('2026-12-01T08:00:00.000Z') },
  });

  // Planned and done on time.
  await db.task.create({
    data: {
      userId: USER_ID,
      projectId: work.id,
      title: 'Inventory before delivery',
      status: 'DONE',
      dueDate: new Date('2026-12-14T00:00:00.000Z'),
      completedAt: new Date('2026-12-14T12:00:00.000Z'),
      estimatedMinutes: 20,
    },
  });
  // Planned, completed late.
  await db.task.create({
    data: {
      userId: USER_ID,
      projectId: work.id,
      title: 'Supplier order',
      status: 'DONE',
      dueDate: new Date('2026-12-15T00:00:00.000Z'),
      completedAt: new Date('2026-12-17T09:00:00.000Z'),
      estimatedMinutes: 15,
    },
  });
  // A recurring series that slipped three times: each instance closed after
  // midnight local time, so each one is a late completion.
  const seriesParent = await db.task.create({
    data: {
      userId: USER_ID,
      title: 'Review JavaScript lesson',
      status: 'DONE',
      dueDate: new Date('2026-12-13T00:00:00.000Z'),
      completedAt: new Date('2026-12-13T10:00:00.000Z'),
      recurrenceRule: { frequency: 'DAILY', interval: 1 },
    },
  });
  for (const due of ['2026-12-14', '2026-12-15', '2026-12-16']) {
    await db.task.create({
      data: {
        userId: USER_ID,
        parentTaskId: seriesParent.id,
        title: 'Review JavaScript lesson',
        status: 'DONE',
        dueDate: new Date(`${due}T00:00:00.000Z`),
        completedAt: new Date(`${due}T23:30:00.000Z`),
        estimatedMinutes: 25,
      },
    });
  }
  // Open work for next week.
  await db.task.create({
    data: {
      userId: USER_ID,
      projectId: stalled.id,
      title: 'Ship the receipt',
      status: 'TODO',
      priority: 'P1_URGENT',
      dueDate: new Date('2026-12-22T00:00:00.000Z'),
    },
  });

  return { work, stalled };
}

describe('Weekly review service (real database)', () => {
  beforeAll(async () => {
    assertSafeDisposableDatabaseUrl(process.env.DATABASE_URL);
    await seed();
  });

  afterAll(async () => {
    await db.task.deleteMany({ where: { userId: USER_ID } });
    await db.project.deleteMany({ where: { userId: USER_ID } });
    await db.dayReceipt.deleteMany({ where: { userId: USER_ID } });
    await db.userPreferences.deleteMany({ where: { userId: USER_ID } });
    await db.user.deleteMany({ where: { id: USER_ID } });
    await db.$disconnect();
  });

  it('answers the four questions from the stored rows', async () => {
    const review = await WeeklyReviewService.getWeeklyReview(
      USER_ID,
      {
        weekStart: '2026-12-14',
        now: new Date('2026-12-17T18:00:00.000Z'),
      },
      TZ
    );

    expect(review.weekStart).toBe('2026-12-14');
    expect(review.weekEnd).toBe('2026-12-20');
    expect(review.timezone).toBe(TZ);
    expect(review.actual.planned).toBe(5);
    expect(review.actual.done).toBe(5);
    expect(review.actual.late).toBe(4);

    const work = review.projects.find((project) => project.name === 'Work');
    expect(work).toMatchObject({ planned: 2, done: 2, progressPercentage: 100, isStalled: false });

    const stalled = review.projects.find((project) => project.name === 'LifeOS');
    expect(stalled?.isStalled).toBe(true);
    expect(stalled?.stallDays).toBeGreaterThan(0);

    const slipped = review.slipped.find((item) => item.title === 'Review JavaScript lesson');
    expect(slipped).toMatchObject({ slipCount: 3, lateCount: 3, rescheduleCount: 0 });

    expect(review.nextWeek[0].title).toBe('Ship the receipt');
    expect(review.nextWeek[0].date).toBe('2026-12-22');
    expect(review.nextWeek[0].slot).toBe('MORNING');
  });

  it('records a due-date push in the ledger when the task is rescheduled', async () => {
    const created = await db.task.create({
      data: {
        userId: USER_ID,
        title: 'Move me',
        status: 'TODO',
        dueDate: new Date('2026-12-15T00:00:00.000Z'),
      },
    });

    const { TasksService } = await import('../../src/lib/services/tasks.service');
    await TasksService.updateTask(USER_ID, created.id, { dueDate: '2026-12-17' });

    const changes = await db.taskDueDateChange.findMany({ where: { taskId: created.id } });
    expect(changes).toHaveLength(1);
    expect(changes[0].fromDueDate?.toISOString().slice(0, 10)).toBe('2026-12-15');
    expect(changes[0].toDueDate?.toISOString().slice(0, 10)).toBe('2026-12-17');
  });
});

describe('Day receipt service (real database)', () => {
  beforeAll(async () => {
    assertSafeDisposableDatabaseUrl(process.env.DATABASE_URL);
    await seed();
  });

  afterAll(async () => {
    await db.task.deleteMany({ where: { userId: USER_ID } });
    await db.project.deleteMany({ where: { userId: USER_ID } });
    await db.dayReceipt.deleteMany({ where: { userId: USER_ID } });
    await db.userPreferences.deleteMany({ where: { userId: USER_ID } });
    await db.user.deleteMany({ where: { id: USER_ID } });
  });

  it('builds the receipt for a day with lines, tally and the day end', async () => {
    const receipt = await ReceiptService.getDayReceipt(
      USER_ID,
      {
        date: '2026-12-14',
        now: new Date('2026-12-14T18:00:00.000Z'),
      },
      TZ
    );

    expect(receipt.date).toBe('2026-12-14');
    expect(receipt.totalCount).toBeGreaterThan(0);
    expect(receipt.closedCount).toBeGreaterThan(0);
    expect(receipt.dayEndsAt).toBe('2026-12-14T22:00:00.000Z');
    expect(receipt.isClosed).toBe(false);
    expect(receipt.lines[0].isDone).toBe(true);
    expect(receipt.tally.itemsDone).toBe(receipt.closedCount);
  });

  it('stamps the day, keeps the first stamp, and can be reopened', async () => {
    const stamped = await ReceiptService.closeDay(USER_ID, {
      date: '2026-12-14',
      now: new Date('2026-12-14T21:04:00.000Z'),
    });
    expect(stamped.isClosed).toBe(true);
    expect(stamped.closedAt).toBe('2026-12-14T21:04:00.000Z');

    // Stamping again is idempotent and keeps the original moment.
    const again = await ReceiptService.closeDay(USER_ID, {
      date: '2026-12-14',
      now: new Date('2026-12-14T23:30:00.000Z'),
    });
    expect(again.closedAt).toBe('2026-12-14T21:04:00.000Z');

    const reopened = await ReceiptService.reopenDay(USER_ID, { date: '2026-12-14' });
    expect(reopened.isClosed).toBe(false);
    expect(reopened.closedAt).toBeNull();
  });

  it("carries the goal through the project, falls back to the task's own goal, and stays empty otherwise", async () => {
    const goal = await db.goal.create({
      data: {
        userId: USER_ID,
        title: 'Ship H-Tech to 100k',
        metricType: 'NUMERIC',
        initialValue: 0,
        currentValue: 62000,
        targetValue: 100000,
        status: 'ACTIVE',
      },
    });
    const linked = await db.project.create({
      data: { userId: USER_ID, name: 'H-Tech', status: 'ACTIVE', goalId: goal.id },
    });
    // Closed on 2026-12-20 local time, which is how a line lands on that day's
    // receipt regardless of the stored due date.
    const doneThatDay = new Date('2026-12-20T09:00:00.000Z');
    const viaProject = await db.task.create({
      data: { userId: USER_ID, projectId: linked.id, title: 'Write the V500PRO description', status: 'DONE', dueDate: doneThatDay, completedAt: doneThatDay },
    });
    const viaOwnGoal = await db.task.create({
      data: { userId: USER_ID, goalId: goal.id, title: 'Direct goal task', status: 'DONE', dueDate: doneThatDay, completedAt: doneThatDay },
    });
    const withoutGoal = await db.task.create({
      data: { userId: USER_ID, title: 'Loose task', status: 'DONE', dueDate: doneThatDay, completedAt: doneThatDay },
    });

    const receipt = await ReceiptService.getDayReceipt(
      USER_ID,
      {
        date: '2026-12-20',
        now: new Date('2026-12-20T10:00:00.000Z'),
      },
      TZ
    );
    const line = (id: string) => receipt.lines.find((candidate) => candidate.id === id);

    // Through the project.
    expect(line(viaProject.id)?.goal).toMatchObject({
      id: goal.id,
      title: 'Ship H-Tech to 100k',
      progressPercentage: 62,
      currentValue: 62000,
      targetValue: 100000,
    });
    // No project, so the task's own goal is used.
    expect(line(viaOwnGoal.id)?.goal?.id).toBe(goal.id);
    // Neither relation: no goal, no tier.
    expect(line(withoutGoal.id)?.goal).toBeNull();

    await db.task.deleteMany({ where: { id: { in: [viaProject.id, viaOwnGoal.id, withoutGoal.id] } } });
    await db.project.deleteMany({ where: { id: linked.id } });
    await db.goal.deleteMany({ where: { id: goal.id } });
  });

  it('rejects a malformed date instead of guessing', async () => {
    await expect(ReceiptService.getDayReceipt(USER_ID, { date: '15/12/2026' })).rejects.toThrow();
  });
});
