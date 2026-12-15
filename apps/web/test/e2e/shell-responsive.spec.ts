// Life OS — Shell at phone width (end-to-end)
// Standards: NFR-A11Y-002, NFR-A11Y-005
//
// Below the tablet breakpoint the sidebar is a drawer: the page gets the full
// width, the header menu opens it, and it closes on navigation or a backdrop
// tap. Above the breakpoint nothing changes.

import { WEEK_FIXTURE } from './receipt-week.fixture';
import { test, expect } from '@playwright/test';

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };

const RECEIPT = {
  date: '2026-12-15',
  timezone: 'Africa/Cairo',
  closedCount: 1,
  totalCount: 2,
  dayEndsAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
  isClosed: false,
  closedAt: null,
  tally: { itemsDone: 1, itemsTotal: 2, freeMinutes: 900, projectsMoved: 1 },
  nextDay: { date: '2026-12-16', readyCount: 1, firstDueTime: '09:00' },
  week: WEEK_FIXTURE,
  lines: [
    { id: 't1', kind: 'TASK', title: 'Inventory before delivery', durationMinutes: 20, isDone: true, dueTime: null, projectName: null, isLate: false },
    { id: 't2', kind: 'TASK', title: 'Supplier order', durationMinutes: 15, isDone: false, dueTime: null, projectName: null, isLate: false },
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
  projects: [],
  slipped: [],
  nextWeek: [],
};

async function mockUser(page: import('@playwright/test').Page, locale = 'en') {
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
          preferences: { locale, theme: 'DARK', defaultCurrency: 'EGP', weekStartsOn: 1, timezone: 'Africa/Cairo' },
        },
      }),
    })
  );
  await page.route('**/api/home/receipt', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: RECEIPT }) })
  );
  await page.route('**/api/home/snapshot', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: { date: '2026-12-15', priorities: [], overdueTasks: [], pendingHabits: [], upcomingDeadlines: [], completedTasksCount: 1, totalTasksCount: 2, completedHabitsCount: 0, totalHabitsCount: 0, dailyProgressPercentage: 50 },
      }),
    })
  );
  await page.route('**/api/review/weekly**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: REVIEW }) })
  );
}

test.describe('Shell at phone width', () => {
  test('the page gets the full width and the sidebar waits off screen', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await mockUser(page);
    await page.goto('/');

    const sidebar = page.locator('.app-sidebar');
    await expect(sidebar).toHaveAttribute('data-open', 'false');

    // Off screen: its right edge sits at or left of the viewport's left edge.
    const box = await sidebar.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x + box!.width).toBeLessThanOrEqual(1);

    // The receipt itself uses the width it was given.
    const paper = page.locator('.receipt-paper');
    const paperBox = await paper.boundingBox();
    expect(paperBox!.width).toBeGreaterThan(320);
  });

  test('the header menu opens the drawer, and navigation closes it', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await mockUser(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'Toggle Navigation' }).click();
    const sidebar = page.locator('.app-sidebar');
    await expect(sidebar).toHaveAttribute('data-open', 'true');
    await expect(page.locator('.app-sidebar-backdrop')).toBeVisible();

    await sidebar.getByRole('link', { name: 'Tasks' }).click();
    await page.waitForURL('**/tasks');
    await expect(page.locator('.app-sidebar')).toHaveAttribute('data-open', 'false');
  });

  test('tapping the backdrop closes the drawer', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await mockUser(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'Toggle Navigation' }).click();
    await expect(page.locator('.app-sidebar')).toHaveAttribute('data-open', 'true');

    await page.locator('.app-sidebar-backdrop').click({ position: { x: 380, y: 400 } });
    await expect(page.locator('.app-sidebar')).toHaveAttribute('data-open', 'false');
  });

  test('the review screen is usable at phone width', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await mockUser(page);
    await page.goto('/review');

    await expect(page.getByRole('heading', { name: 'Weekly review' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'What actually happened' })).toBeVisible();

    const statCard = page.locator('.review-actual-card');
    const cardBox = await statCard.boundingBox();
    expect(cardBox!.width).toBeGreaterThan(320);
  });
});

test.describe('Shell above the breakpoint', () => {
  test('the sidebar stays in place and the layout is unchanged', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await mockUser(page);
    await page.goto('/');

    const sidebar = page.locator('.app-sidebar');
    const box = await sidebar.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(259);
    expect(box!.x).toBeLessThanOrEqual(1);

    // It is visible without opening anything.
    await expect(sidebar).toBeVisible();
    await expect(page.locator('.app-sidebar-backdrop')).toHaveCount(0);
  });
});
