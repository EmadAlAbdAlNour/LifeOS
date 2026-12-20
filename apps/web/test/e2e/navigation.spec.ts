// Life OS — Navigation and links (end-to-end)
// Standards: FR-NAV, NFR-A11Y-002
//
// Every destination in the shell is reachable, and every protected route sends
// an unauthenticated visitor to /login with the page it was trying to open.

import { WEEK_FIXTURE } from './receipt-week.fixture';
import { test, expect } from '@playwright/test';


async function mockAuthenticated(page: import('@playwright/test').Page) {
  await page.context().addCookies([
    { name: 'lifeos_access_token', value: 'mock_jwt_access_token', url: 'http://localhost:3000' },
  ]);
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'usr_mock_123',
            email: 'test@lifeos.local',
            name: 'Life OS User',
            preferences: { locale: 'en', theme: 'DARK', defaultCurrency: 'EGP', weekStartsOn: 1, timezone: 'Africa/Cairo' },
          },
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          date: '2026-12-15',
          timezone: 'Africa/Cairo',
          closedCount: 0,
          totalCount: 0,
          lines: [],
          dayEndsAt: new Date(Date.now() + 3600_000).toISOString(),
          isClosed: false,
          closedAt: null,
          tally: { itemsDone: 0, itemsTotal: 0, freeMinutes: 960, projectsMoved: 0 },
          nextDay: { date: '2026-12-16', readyCount: 0, firstDueTime: null },
          week: WEEK_FIXTURE,
          priorities: [],
          overdueTasks: [],
          pendingHabits: [],
          upcomingDeadlines: [],
          completedTasksCount: 0,
          totalTasksCount: 0,
          completedHabitsCount: 0,
          totalHabitsCount: 0,
          dailyProgressPercentage: 0,
          weekStart: '2026-12-14',
          weekEnd: '2026-12-20',
          daysInWeek: 7,
          daysClosed: 0,
          days: [],
          actual: { planned: 0, done: 0, late: 0 },
          projects: [],
          slipped: [],
          nextWeek: [],
          items: [],
          total: 0,
        },
      }),
    });
  });
}

test.describe('Sidebar navigation', () => {
  test('every sidebar entry points at a route that exists', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockAuthenticated(page);
    await page.goto('/');
    // The shell mounts after the client-side auth check resolves; wait for it
    // instead of reading the DOM on the first paint.
    await expect(page.locator('.app-sidebar')).toBeVisible();

    const hrefs = await page.locator('.app-sidebar a[href^="/"]').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('href') ?? '')
    );

    for (const expected of [
      '/',
      '/review',
      '/tasks',
      '/projects',
      '/goals',
      '/habits',
      '/finances',
      '/notes',
      '/settings',
    ]) {
      expect(hrefs, `sidebar is missing ${expected}`).toContain(expected);
    }

    // Every one of them answers with a rendered page.
    for (const href of hrefs) {
      const response = await page.goto(href);
      expect(response?.status(), `GET ${href}`).toBe(200);
    }
  });

  test('clicking the review entry lands on the review', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockAuthenticated(page);
    await page.goto('/');

    await page.locator('.app-sidebar').getByRole('link', { name: 'Review' }).click();
    await page.waitForURL((url) => new URL(url).pathname === '/review');
    await expect(page.getByRole('heading', { name: 'Weekly review' })).toBeVisible();
  });

  test('the review link is in the sidebar and marked current on /review', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockAuthenticated(page);
    await page.goto('/review');

    const link = page.locator('.app-sidebar').getByRole('link', { name: 'Review' });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('aria-current', 'page');
  });
});

test.describe('Protected routes', () => {
  for (const path of ['/', '/review', '/tasks', '/projects', '/goals', '/habits', '/finances', '/notes', '/settings']) {
    test(`${path} sends a signed-out visitor to /login with the target`, async ({ page }) => {
      await page.goto(path);
      await page.waitForURL(/\/login/, { timeout: 8000 });
      const url = new URL(page.url());
      expect(url.pathname).toBe('/login');
      if (path !== '/') {
        expect(url.searchParams.get('from')).toBe(path);
      }
    });
  }
});

test.describe('In-page links', () => {
  test('the receipt hands the day to the review, and the column reaches tasks', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockAuthenticated(page);
    await page.goto('/');

    // The hero's one call to action opens the day's receipt, which is /review.
    const openReceipt = page.locator('a[href="/review"]').first();
    await expect(openReceipt).toBeVisible();
    await openReceipt.click();
    await page.waitForURL('**/review');

    // And the column's own tasks destination still goes where it says.
    await page.getByRole('navigation').first().getByRole('link', { name: /Tasks|المهام/ }).first().click();
    await page.waitForURL('**/tasks');
  });
});
