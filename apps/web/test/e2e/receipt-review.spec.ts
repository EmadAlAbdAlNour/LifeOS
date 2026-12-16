// Life OS — Receipt home and weekly review (end-to-end)
// Standards: FR-HOME-006, NFR-A11Y-002, NFR-L10N-001

import { WEEK_FIXTURE } from './receipt-week.fixture';
import { test, expect } from '@playwright/test';

const RECEIPT = {
  date: '2026-12-15',
  timezone: 'Africa/Cairo',
  closedCount: 1,
  totalCount: 3,
  dayEndsAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
  isClosed: false,
  closedAt: null,
  tally: { itemsDone: 1, itemsTotal: 3, freeMinutes: 800, projectsMoved: 1 },
  nextDay: { date: '2026-12-16', readyCount: 2, firstDueTime: '12:30' },
  week: WEEK_FIXTURE,
  lines: [
    {
      id: 't1',
      kind: 'TASK',
      title: 'جرد الصندوق قبل التسليم',
      durationMinutes: 20,
      isDone: true,
      dueTime: null,
      projectName: 'الشغل',
      isLate: false,
    },
    {
      id: 't2',
      kind: 'TASK',
      title: 'مراجعة 3 طلبات واتساب',
      durationMinutes: 20,
      isDone: false,
      dueTime: null,
      projectName: null,
      isLate: false,
    },
    {
      id: 'h1',
      kind: 'HABIT',
      title: 'قراءة 10 صفحات',
      durationMinutes: 10,
      isDone: false,
      dueTime: null,
      projectName: null,
      isLate: false,
    },
  ],
};

const REVIEW = {
  weekStart: '2026-12-14',
  weekEnd: '2026-12-20',
  timezone: 'Africa/Cairo',
  daysInWeek: 7,
  daysClosed: 3,
  days: [
    { date: '2026-12-14', dayOfWeek: 1, completedCount: 4 },
    { date: '2026-12-15', dayOfWeek: 2, completedCount: 3 },
    { date: '2026-12-16', dayOfWeek: 3, completedCount: 0 },
    { date: '2026-12-17', dayOfWeek: 4, completedCount: 2 },
    { date: '2026-12-18', dayOfWeek: 5, completedCount: 0 },
    { date: '2026-12-19', dayOfWeek: 6, completedCount: 0 },
    { date: '2026-12-20', dayOfWeek: 0, completedCount: 0 },
  ],
  actual: { planned: 31, done: 18, late: 13 },
  projects: [
    {
      id: 'p1',
      name: 'الشغل',
      status: 'ACTIVE',
      planned: 13,
      done: 12,
      progressPercentage: 92,
      stallDays: 0,
      isStalled: false,
      lastActivityAt: '2026-12-17T00:00:00.000Z',
    },
    {
      id: 'p2',
      name: 'LifeOS',
      status: 'ACTIVE',
      planned: 1,
      done: 0,
      progressPercentage: 0,
      stallDays: 6,
      isStalled: true,
      lastActivityAt: null,
    },
  ],
  slipped: [
    { id: 's1', title: 'مراجعة درس JavaScript', projectName: 'تعلم', slipCount: 3, rescheduleCount: 0, lateCount: 3 },
    { id: 's2', title: 'جرد الصندوق', projectName: null, slipCount: 2, rescheduleCount: 1, lateCount: 1 },
  ],
  nextWeek: [
    { rank: 1, taskId: 'n1', title: 'رفع 12 منتج رابو', projectName: 'H-Tech', date: '2026-12-21', dayOfWeek: 1, slot: 'MORNING', startTime: '09:00' },
    { rank: 2, taskId: 'n2', title: 'إقفال جرد الشهر', projectName: 'الشغل', date: '2026-12-24', dayOfWeek: 4, slot: 'MORNING', startTime: '09:00' },
    { rank: 3, taskId: 'n3', title: 'JavaScript: الدوال', projectName: 'تعلم', date: '2026-12-23', dayOfWeek: 3, slot: 'MIDDAY', startTime: '13:00' },
  ],
};

async function mockUser(page: import('@playwright/test').Page) {
  await page.context().addCookies([
    { name: 'lifeos_access_token', value: 'mock_jwt_access_token', url: 'http://localhost:3000' },
  ]);
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          id: 'usr_mock_123',
          email: 'test@lifeos.local',
          name: 'Life OS User',
          preferences: { locale: 'ar', theme: 'DARK', defaultCurrency: 'EGP', weekStartsOn: 1, timezone: 'Africa/Cairo' },
        },
      }),
    })
  );
}

test.describe('Home receipt (direction A)', () => {
  test('shows the day as a receipt with a countdown and the stamp action', async ({ page }) => {
    await mockUser(page);
    await page.route('**/api/home/receipt', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: RECEIPT }) })
    );
    await page.route('**/api/home/snapshot', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { date: '2026-12-15', priorities: [], overdueTasks: [], pendingHabits: [], upcomingDeadlines: [], completedTasksCount: 1, totalTasksCount: 3, completedHabitsCount: 0, totalHabitsCount: 1, dailyProgressPercentage: 33 },
        }),
      })
    );

    await page.goto('/');

    await expect(page.getByText('دفتر اليوم').first()).toBeVisible();
    await expect(page.getByText('جرد الصندوق قبل التسليم')).toBeVisible();
    await expect(page.getByRole('button', { name: /أنهيت اليوم/ })).toBeVisible();
    await expect(page.getByText('باقي على آخر اليوم').first()).toBeVisible();
    // No shift language anywhere on the screen.
    await expect(page.getByText(/وردية/)).toHaveCount(0);
  });

  test('the hero shows the goal behind the next task, and nothing when there is none', async ({ page }) => {
    await mockUser(page);
    const withGoal = {
      ...RECEIPT,
      lines: RECEIPT.lines.map((line) =>
        line.id === 't2'
          ? {
              ...line,
              projectName: 'H-Tech',
              goal: {
                id: 'g2',
                title: 'أوصل لـ 100 ألف جنيه مبيعات H-Tech',
                progressPercentage: 62,
                currentValue: 62000,
                targetValue: 100000,
              },
            }
          : line
      ),
    };
    await page.route('**/api/home/receipt', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: withGoal }) })
    );
    await page.route('**/api/home/snapshot', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { date: '2026-12-15', priorities: [], overdueTasks: [], pendingHabits: [], upcomingDeadlines: [], completedTasksCount: 1, totalTasksCount: 3, completedHabitsCount: 0, totalHabitsCount: 1, dailyProgressPercentage: 33 } }),
      })
    );

    await page.goto('/');

    const hero = page.getByRole('region', { name: 'دلوقتي' });
    // The rendered name glues "لـ" to its word with a non-breaking space and
    // "H-Tech" with a non-breaking hyphen, so this matches the text rather than
    // the literal string.
    await expect(hero.getByText(/أوصل لـ\s100 ألف جنيه مبيعات H.Tech/)).toBeVisible();
    const bar = hero.getByRole('progressbar', { name: 'أوصل لـ 100 ألف جنيه مبيعات H-Tech' });
    await expect(bar).toHaveAttribute('aria-valuenow', '62');
    // The fraction is the goal's own numbers, in the app's digits.
    await expect(hero.getByText('62,000 / 100,000')).toBeVisible();
  });

  test('the bar fills exactly the goal fraction, at both widths', async ({ page }) => {
    await mockUser(page);
    const withGoal = {
      ...RECEIPT,
      lines: RECEIPT.lines.map((line) =>
        line.id === 't2'
          ? {
              ...line,
              projectName: 'H-Tech',
              goal: {
                id: 'g2',
                title: 'أوصل لـ 100 ألف جنيه مبيعات H-Tech',
                progressPercentage: 62,
                currentValue: 62000,
                targetValue: 100000,
              },
            }
          : line
      ),
    };
    await page.route('**/api/home/receipt', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: withGoal }) })
    );
    await page.route('**/api/home/snapshot', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { date: '2026-12-15', priorities: [], overdueTasks: [], pendingHabits: [], upcomingDeadlines: [], completedTasksCount: 1, totalTasksCount: 3, completedHabitsCount: 0, totalHabitsCount: 1, dailyProgressPercentage: 33 } }),
      })
    );

    // The fill is a percentage of the track it sits in, so it has to hold at
    // every width, not only the one it was built at.
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await page.waitForSelector('.home-hero-goal', { timeout: 20000 });
      const measured = await page.evaluate(() => {
        const track = document.querySelector('.home-hero-goal-bar') as HTMLElement;
        const fill = document.querySelector('.home-hero-goal-fill') as HTMLElement;
        return {
          trackWidth: track.getBoundingClientRect().width,
          fillWidth: fill.getBoundingClientRect().width,
        };
      });
      const ratio = (measured.fillWidth / measured.trackWidth) * 100;
      expect(measured.trackWidth).toBeGreaterThan(100);
      expect(Math.abs(ratio - 62)).toBeLessThanOrEqual(1);
    }
  });

  test('a line with no goal shows no goal tier', async ({ page }) => {
    await mockUser(page);
    await page.route('**/api/home/receipt', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: RECEIPT }) })
    );
    await page.route('**/api/home/snapshot', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { date: '2026-12-15', priorities: [], overdueTasks: [], pendingHabits: [], upcomingDeadlines: [], completedTasksCount: 1, totalTasksCount: 3, completedHabitsCount: 0, totalHabitsCount: 1, dailyProgressPercentage: 33 } }),
      })
    );

    await page.goto('/');

    const hero = page.getByRole('region', { name: 'دلوقتي' });
    await expect(hero.getByText('مراجعة 3 طلبات واتساب')).toBeVisible();
    await expect(hero.getByRole('progressbar')).toHaveCount(0);
  });

  test('closing over open lines asks first and names how many are open', async ({ page }) => {
    await mockUser(page);
    let closeCalls = 0;
    await page.route('**/api/home/receipt', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: RECEIPT }) })
    );
    await page.route('**/api/home/snapshot', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { date: '2026-12-15', priorities: [], overdueTasks: [], pendingHabits: [], upcomingDeadlines: [], completedTasksCount: 1, totalTasksCount: 3, completedHabitsCount: 0, totalHabitsCount: 1, dailyProgressPercentage: 33 } }) })
    );
    await page.route('**/api/home/receipt/close', async (route) => {
      closeCalls += 1;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { ...RECEIPT, isClosed: true, closedAt: new Date().toISOString() } }) });
    });

    await page.goto('/');
    await page.getByRole('button', { name: /أنهيت اليوم/ }).click();

    // Nothing was written, and the ask names the open count. Two open lines
    // take the Arabic dual: "بندين مفتوحين", not "٢ بنود مفتوحة".
    const confirm = page.getByRole('group', { name: 'تأكيد إقفال اليوم' });
    await expect(confirm).toBeVisible();
    await expect(confirm.getByText(/بندين مفتوحين/)).toBeVisible();
    expect(closeCalls).toBe(0);

    // The bright control is the safe one: keeping the day open is filled, and
    // closing over unfinished work stays a bordered, quieter press.
    const safe = confirm.getByRole('button', { name: 'لسه فيه شغل' });
    const close = confirm.getByRole('button', { name: 'اقفل اليوم' });
    const background = (button: typeof safe) =>
      button.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await background(safe)).not.toBe('rgba(0, 0, 0, 0)');
    expect(await background(close)).toBe('rgba(0, 0, 0, 0)');

    // Backing out leaves the day open and writes nothing.
    await safe.click();
    await expect(confirm).toHaveCount(0);
    expect(closeCalls).toBe(0);

    // Confirming is what writes the stamp.
    await page.getByRole('button', { name: /أنهيت اليوم/ }).click();
    await page.getByRole('button', { name: 'اقفل اليوم' }).click();
    await expect.poll(() => closeCalls).toBe(1);
  });

  test('the week strip runs seven days from today, between the slip and the stamp', async ({ page }) => {
    await mockUser(page);
    await page.route('**/api/home/receipt', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: RECEIPT }) })
    );
    await page.route('**/api/home/snapshot', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { date: '2026-12-15', priorities: [], overdueTasks: [], pendingHabits: [], upcomingDeadlines: [], completedTasksCount: 1, totalTasksCount: 3, completedHabitsCount: 0, totalHabitsCount: 1, dailyProgressPercentage: 33 } }) })
    );

    await page.goto('/');

    const strip = page.getByRole('region', { name: 'الأسبوع الجاي' });
    await expect(strip).toBeVisible();
    const cells = strip.getByRole('listitem');
    await expect(cells).toHaveCount(7);

    // It starts at today, and today is the only cell marked as today.
    await expect(cells.nth(0)).toHaveAttribute('aria-current', 'date');
    await expect(cells.nth(0)).toContainText('ثلاثاء');
    await expect(strip.locator('[aria-current="date"]')).toHaveCount(1);

    // A day with nothing due shows the name and no number, never a zero.
    await expect(cells.nth(1).locator('.receipt-week-count')).toHaveCount(0);
    // A day with open work shows the count.
    await expect(cells.nth(2).locator('.receipt-week-count')).toHaveText('1');
    await expect(cells.nth(4).locator('.receipt-week-count')).toHaveText('3');

    // The achievement number is one quiet line beside the strip, in the dual.
    await expect(strip.getByText('بندين اتقفلوا الأسبوع ده')).toBeVisible();

    // Reading order down the page: the slip, then the week, then the stamp.
    const slip = await page.locator('.receipt-paper').boundingBox();
    const week = await strip.boundingBox();
    const stamp = await page.locator('.receipt-stamp-button').boundingBox();
    expect(slip && week && stamp).toBeTruthy();
    if (slip && week && stamp) {
      expect(week.y).toBeGreaterThanOrEqual(slip.y + slip.height - 1);
      expect(stamp.y).toBeGreaterThanOrEqual(week.y + week.height - 1);
    }
  });

  test('a single open line takes the singular in the ask and on the stamp', async ({ page }) => {
    await mockUser(page);
    const oneOpen = {
      ...RECEIPT,
      closedCount: 2,
      lines: RECEIPT.lines.map((line, index) => ({ ...line, isDone: index !== 1 })),
    };
    await page.route('**/api/home/receipt', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: oneOpen }) })
    );
    await page.route('**/api/home/snapshot', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { date: '2026-12-15', priorities: [], overdueTasks: [], pendingHabits: [], upcomingDeadlines: [], completedTasksCount: 2, totalTasksCount: 3, completedHabitsCount: 0, totalHabitsCount: 1, dailyProgressPercentage: 67 } }) })
    );

    await page.goto('/');

    // One open line is written in the noun: "باقي بند واحد", not "باقي ١ بنود".
    const stamp = page.getByRole('button', { name: /أنهيت اليوم/ });
    await expect(stamp.getByText('باقي بند واحد')).toBeVisible();

    await stamp.click();
    const confirm = page.getByRole('group', { name: 'تأكيد إقفال اليوم' });
    await expect(confirm.getByText(/بند واحد مفتوح/)).toBeVisible();
    await expect(confirm.getByText(/[١1] بنود/)).toHaveCount(0);
  });

  test('closing a finished day is one press with no ask', async ({ page }) => {
    await mockUser(page);
    const finished = {
      ...RECEIPT,
      lines: RECEIPT.lines.map((line) => ({ ...line, isDone: true })),
      closedCount: 3,
      totalCount: 3,
    };
    let closeCalls = 0;
    await page.route('**/api/home/receipt', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: finished }) })
    );
    await page.route('**/api/home/snapshot', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { date: '2026-12-15', priorities: [], overdueTasks: [], pendingHabits: [], upcomingDeadlines: [], completedTasksCount: 3, totalTasksCount: 3, completedHabitsCount: 1, totalHabitsCount: 1, dailyProgressPercentage: 100 } }) })
    );
    await page.route('**/api/home/receipt/close', async (route) => {
      closeCalls += 1;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { ...finished, isClosed: true, closedAt: new Date().toISOString() } }) });
    });

    await page.goto('/');
    // Every line is closed, so the hero's own button stamps straight away.
    await page.getByRole('button', { name: /أنهيت اليوم/ }).first().click();
    await expect.poll(() => closeCalls).toBe(1);
    await expect(page.getByRole('group', { name: 'تأكيد إقفال اليوم' })).toHaveCount(0);
  });

  test('stamping the day shows the closing state with the tally', async ({ page }) => {
    await mockUser(page);
    let stamped = false;
    await page.route('**/api/home/receipt', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: stamped ? { ...RECEIPT, isClosed: true, closedAt: new Date().toISOString() } : RECEIPT }),
      })
    );
    await page.route('**/api/home/snapshot', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { date: '2026-12-15', priorities: [], overdueTasks: [], pendingHabits: [], upcomingDeadlines: [], completedTasksCount: 1, totalTasksCount: 3, completedHabitsCount: 0, totalHabitsCount: 1, dailyProgressPercentage: 33 } }) })
    );
    await page.route('**/api/home/receipt/close', async (route) => {
      stamped = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { ...RECEIPT, isClosed: true, closedAt: new Date().toISOString() } }),
      });
    });

    await page.goto('/');
    // Two lines are still open, so the stamp asks first.
    await page.getByRole('button', { name: /أنهيت اليوم/ }).click();
    await page.getByRole('button', { name: 'اقفل اليوم' }).click();

    await expect(page.getByText('أنهيت', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/من وقتك الحر/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'شوف كشف الأسبوع' })).toBeVisible();
  });
});

test.describe('Weekly review', () => {
  test('answers the four questions with the exact Arabic labels', async ({ page }) => {
    await mockUser(page);
    await page.route('**/api/review/weekly**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: REVIEW }) })
    );

    await page.goto('/review');

    await expect(page.getByRole('heading', { name: 'كشف الأسبوع' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'اللي حصل فعلاً' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'حركة المشاريع' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'تأخر أكثر من مرة' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /الأسبوع القادم/ })).toBeVisible();

    await expect(page.getByText('خططت').first()).toBeVisible();
    await expect(page.getByText('أنجزت').first()).toBeVisible();
    await expect(page.getByText('تأخر', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/لم يتحرك/).first()).toBeVisible();
    await expect(page.getByText(/مرات/).first()).toBeVisible();
    await expect(page.getByText('مرتين').first()).toBeVisible();
  });

  test('archiving a stalled project calls the project endpoint and drops it from the list', async ({ page }) => {
    await mockUser(page);
    let archived = false;
    await page.route('**/api/review/weekly**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { ...REVIEW, projects: archived ? REVIEW.projects.filter((project) => project.id !== 'p2') : REVIEW.projects },
        }),
      })
    );
    const patch = page.waitForRequest(
      (request) => request.url().includes('/api/projects/p2') && request.method() === 'PATCH'
    );
    await page.route('**/api/projects/p2', async (route) => {
      archived = true;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) });
    });

    await page.goto('/review');
    await page.getByRole('button', { name: 'أرشفه' }).click();

    const request = await patch;
    expect(request.postDataJSON()).toEqual({ status: 'ARCHIVED' });
    await expect(page.getByTestId('review-project-p2')).toHaveCount(0);
  });
});
