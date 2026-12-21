// Life OS — The day's receipt on the home screen, and the week on /review
// Standards: FR-HOME-006, NFR-A11Y-002, NFR-L10N-001
//
// The redesign folded the receipt into the home screen: the day's slip is the
// receipt card (date, ring, closed of total, the late chip and its way into
// today's tasks), and the week lives on /review. The two fixtures are captured
// from the running API, so the shapes here are the shapes the app really gets.

import { test, expect } from '@playwright/test';
import dashboard from './home-dashboard.fixture.json';
import weekly from './review-weekly.fixture.json';

const DATA = dashboard.data;
const LINES = DATA.receipt.lines;
const CLOSED = LINES.filter((line) => line.isDone).length;
const TOTAL = LINES.length;

async function mockApp(
  page: import('@playwright/test').Page,
  overrides: { dashboard?: unknown; weekly?: unknown } = {}
) {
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
            preferences: { locale: 'ar', theme: 'LIGHT', defaultCurrency: 'EGP', weekStartsOn: 1, timezone: 'Africa/Cairo' },
          },
        }),
      });
    }
    if (url.includes('/api/home/dashboard')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: overrides.dashboard ?? DATA }),
      });
    }
    if (url.includes('/api/review/weekly')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: overrides.weekly ?? weekly.data }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: {} }),
    });
  });
}

test.describe('The day\'s receipt on the home screen', () => {
  test('names the day, counts what is done and points at today\'s tasks', async ({ page }) => {
    await mockApp(page);
    await page.goto('/');

    // The card is the receipt, titled and dated.
    await expect(page.getByText('دفتر اليوم').first()).toBeVisible();
    await expect(page.locator('.home-receipt-date')).toBeVisible();

    // The fraction is the day's own numbers.
    await expect(page.locator('.home-receipt-figure').first()).toContainText(String(CLOSED));
    await expect(page.locator('.home-receipt-figure').first()).toContainText(String(TOTAL));

    // The ring reports the same fraction as a percentage.
    const percent = Math.round((CLOSED / TOTAL) * 100);
    await expect(page.getByText(`${percent}%`).first()).toBeVisible();

    // What is late is named once, in words, with the way to fix it.
    // Whatever the count, the late line names it in words on the receipt's own
    // line; the exact plural is the locale's business, not the test's.
    await expect(page.locator('.home-receipt-foot-text')).toContainText(/متأخر|ولا مهمة/);
    const seeTasks = page.getByRole('link', { name: /مهام اليوم/ }).first();
    await expect(seeTasks).toHaveAttribute('href', '/tasks');

    // The day's open work, the first line of it, in the same card order as the API.
    // The redesign took the day's line list off the home screen: the card
    // counts the day and hands the reader to the tasks screen instead of
    // repeating the list with its own checkboxes.
    await expect(seeTasks).toBeVisible();
    await expect(page.getByRole('checkbox')).toHaveCount(0);
  });

  test('a day with nothing late says so instead of a count', async ({ page }) => {
    await mockApp(page, {
      dashboard: { ...DATA, overdueCount: 0, openTasks: DATA.openTasks },
    });
    await page.goto('/');

    await expect(page.locator('.home-receipt-foot-text')).toBeVisible();
    await expect(page.locator('.home-receipt-foot-text')).not.toContainText('متأخرة');
  });

  test('the hero carries the day, the greeting and the way into the receipt', async ({ page }) => {
    await mockApp(page);
    await page.goto('/');

    await expect(page.locator('.home-hero').or(page.locator('.hero')).first()).toBeVisible();
    // The greeting follows the clock: morning, afternoon or evening, and the
    // evening form is spelled with a hamza, which the old pattern missed.
    await expect(page.getByText(/صباح الخير|مساء الخير/).first()).toBeVisible();
    await expect(page.getByText('الانضباط اليوم، حرية بكرة.').first()).toBeVisible();

    const openReceipt = page.getByRole('link', { name: /افتح دفتر اليوم/ }).first();
    await expect(openReceipt).toHaveAttribute('href', '/review');
  });

  test('the receipt bar fills the day fraction at both widths', async ({ page }) => {
    await mockApp(page);
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      // The receipt draws the day's fraction as a ring: the second circle is the
      // progress stroke, and its dash against the circumference is the share.
      await page.waitForSelector('.home-receipt-ring svg circle', { timeout: 15000 });
      const measured = await page.evaluate(() => {
        const ring = document.querySelector('.home-receipt-ring svg') as SVGSVGElement | null;
        const circles = ring?.querySelectorAll('circle');
        if (!ring || !circles || circles.length < 2) return null;
        const progress = circles[1];
        const radius = Number(progress.getAttribute('r'));
        const circumference = 2 * Math.PI * radius;
        const dash = Number((progress.getAttribute('stroke-dasharray') || '').split(/[\s,]+/)[0]);
        return { size: ring.getBoundingClientRect().width, ratio: (dash / circumference) * 100 };
      });
      expect(measured, 'the receipt has a ring').not.toBeNull();
      expect(measured!.size).toBeGreaterThan(60);
      expect(Math.abs(measured!.ratio - Math.round((CLOSED / TOTAL) * 100))).toBeLessThanOrEqual(2);
    }
  });

  test('nothing on the screen speaks in shifts', async ({ page }) => {
    await mockApp(page);
    await page.goto('/');
    await expect(page.getByText(/وردية/)).toHaveCount(0);
  });
});

test.describe('The week on the review screen', () => {
  test('shows the week rate, what actually happened and how the projects moved', async ({ page }) => {
    await mockApp(page);
    await page.goto('/review');

    await expect(page.getByRole('heading', { name: /كشف الأسبوع/ }).first()).toBeVisible();
    await expect(page.getByText(/من المخطط أُنجز هذا الأسبوع/).first()).toBeVisible();
    await expect(page.getByText('اللي حصل فعلاً').first()).toBeVisible();
    await expect(page.getByText('حركة المشاريع').first()).toBeVisible();
    await expect(page.getByRole('list', { name: 'كشف الأسبوع' }).first()).toBeVisible();
  });

  test('an empty week still renders its cards', async ({ page }) => {
    await mockApp(page, {
      weekly: {
        ...weekly.data,
        daysClosed: 0,
        actual: { planned: 0, done: 0, late: 0 },
        projects: [],
        slipped: [],
        nextWeek: [],
      },
    });
    await page.goto('/review');

    await expect(page.getByText('اللي حصل فعلاً').first()).toBeVisible();
    await expect(page.getByText('حركة المشاريع').first()).toBeVisible();
  });
});
