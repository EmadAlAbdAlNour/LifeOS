// Life OS — Week strip and the receipt's day boundary against real PostgreSQL
// Standards: FR-HOME-001..006, AGENTS.md §6.5 (disposable local database only)
//
// Two things are held here. First, Task.dueDate is a date column, so it is
// compared against the calendar date and never against the instant the local
// day begins: doing the latter shifted the day a day early for every zone east
// of UTC, which hid a Cairo user's own day from his receipt. Second, the strip
// and the achievement number must agree with the review about what "this week"
// means, because two answers to that in one product is a defect.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { db } from '@lifeos/database';
import { assertSafeDisposableDatabaseUrl } from '../../../../packages/database/test/integration/safety-guard';
import { ReceiptService } from '../../src/lib/services/receipt.service';
import { WeeklyReviewService } from '../../src/lib/services/review.service';

const USER_ID = 'usr-receipt-week-0001';
const TZ = 'Africa/Cairo';
// Wednesday 16 December 2026, mid-morning in Cairo.
const NOW = new Date('2026-12-16T10:00:00.000Z');

async function clean() {
  await db.task.deleteMany({ where: { userId: USER_ID } });
  await db.dayReceipt.deleteMany({ where: { userId: USER_ID } });
  await db.userPreferences.deleteMany({ where: { userId: USER_ID } });
  await db.user.deleteMany({ where: { id: USER_ID } });
}

beforeAll(async () => {
  assertSafeDisposableDatabaseUrl(process.env.DATABASE_URL);
  await clean();
  await db.user.create({
    data: {
      id: USER_ID,
      email: 'receipt.week@lifeos.local',
      passwordHash: 'x',
      preferences: { create: { timezone: TZ, weekStartsOn: 1, locale: 'ar', theme: 'DARK' } },
    },
  });

  const due = (date: string) => new Date(`${date}T00:00:00.000Z`);
  const at = (iso: string) => new Date(iso);

  await db.task.createMany({
    data: [
      // Today, open: belongs on today's receipt and in today's cell.
      { userId: USER_ID, title: 'Today open', status: 'TODO', dueDate: due('2026-12-16') },
      // Yesterday, still open: not today's work, and before the strip starts.
      { userId: USER_ID, title: 'Yesterday open', status: 'TODO', dueDate: due('2026-12-15') },
      // Two open on Friday the 18th: three days from today.
      { userId: USER_ID, title: 'Friday one', status: 'TODO', dueDate: due('2026-12-18') },
      { userId: USER_ID, title: 'Friday two', status: 'IN_PROGRESS', dueDate: due('2026-12-18') },
      // Closed and cancelled work never counts as open.
      { userId: USER_ID, title: 'Today done', status: 'DONE', dueDate: due('2026-12-16'), completedAt: at('2026-12-16T09:00:00.000Z') },
      { userId: USER_ID, title: 'Tomorrow cancelled', status: 'CANCELLED', dueDate: due('2026-12-17') },
      // Finished inside this week (Mon 14 to Sun 20), and one finished last week.
      { userId: USER_ID, title: 'Monday done', status: 'DONE', dueDate: due('2026-12-14'), completedAt: at('2026-12-14T09:00:00.000Z') },
      { userId: USER_ID, title: 'Last week done', status: 'DONE', dueDate: due('2026-12-09'), completedAt: at('2026-12-09T09:00:00.000Z') },
    ],
  });
});

afterAll(async () => {
  await clean();
  await db.$disconnect();
});

describe('Day receipt boundary and week strip', () => {
  it("puts the user's own local day on the receipt, not the day before", async () => {
    const receipt = await ReceiptService.getDayReceipt(USER_ID, { now: NOW }, TZ);
    expect(receipt.date).toBe('2026-12-16');
    const titles = receipt.lines.map((line) => line.title);
    expect(titles).toContain('Today open');
    expect(titles).not.toContain('Yesterday open');
  });

  it('runs seven cells from today forward, counting only open work due that day', async () => {
    const receipt = await ReceiptService.getDayReceipt(USER_ID, { now: NOW }, TZ);
    expect(receipt.week.days).toHaveLength(7);
    expect(receipt.week.days[0].date).toBe('2026-12-16');
    expect(receipt.week.days[6].date).toBe('2026-12-22');
    expect(receipt.week.days.map((day) => day.dayOfWeek)).toEqual([3, 4, 5, 6, 0, 1, 2]);

    const counts = Object.fromEntries(receipt.week.days.map((day) => [day.date, day.openCount]));
    expect(counts['2026-12-16']).toBe(1); // today's open task, not the done one
    expect(counts['2026-12-17']).toBe(0); // only a cancelled task is due
    expect(counts['2026-12-18']).toBe(2);
    expect(counts['2026-12-15']).toBeUndefined(); // yesterday is behind the strip

    expect(receipt.week.days.filter((day) => day.isToday)).toHaveLength(1);
    expect(receipt.week.days[0].isToday).toBe(true);
  });

  it('counts the same week as the review, so the two screens cannot disagree', async () => {
    const receipt = await ReceiptService.getDayReceipt(USER_ID, { now: NOW }, TZ);
    const review = await WeeklyReviewService.getWeeklyReview(USER_ID, { now: NOW }, TZ);

    expect(receipt.week.weekStart).toBe(review.weekStart);
    expect(receipt.week.weekEnd).toBe(review.weekEnd);
    expect(receipt.week.weekStart).toBe('2026-12-14');
    expect(receipt.week.doneThisWeek).toBe(2);
    expect(receipt.week.doneThisWeek).toBe(review.actual.done);
  });

  it("counts the next local day's open work on the next-day card", async () => {
    const receipt = await ReceiptService.getDayReceipt(USER_ID, { now: NOW }, TZ);
    // The 17th holds only a cancelled task, so nothing is ready for it.
    expect(receipt.nextDay.date).toBe('2026-12-17');
    expect(receipt.nextDay.readyCount).toBe(0);
  });
});
