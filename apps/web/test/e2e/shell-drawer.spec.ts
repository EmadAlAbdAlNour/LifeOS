// Life OS — The shell drawer at phone width, in both locales
// Standards: NFR-A11Y-002, NFR-A11Y-005, FR-I18N-001
//
// The earlier check missed three defects because it never opened the drawer in
// Arabic at phone width with the page behind it. This spec asserts exactly
// that: the drawer overlays instead of squeezing, it is painted from the app's
// theme tokens, and every label follows the locale and fits without truncation.

import { WEEK_FIXTURE } from './receipt-week.fixture';
import { test, expect } from '@playwright/test';

const RECEIPT = {
  date: '2026-12-15',
  timezone: 'Africa/Cairo',
  closedCount: 6,
  totalCount: 9,
  dayEndsAt: new Date(Date.now() + 75 * 60 * 1000).toISOString(),
  isClosed: false,
  closedAt: null,
  tally: { itemsDone: 6, itemsTotal: 9, freeMinutes: 165, projectsMoved: 3 },
  nextDay: { date: '2026-12-16', readyCount: 3, firstDueTime: '12:30' },
  week: WEEK_FIXTURE,
  lines: [
    { id: 't1', kind: 'TASK', title: 'جرد الصندوق قبل التسليم', durationMinutes: 20, isDone: true, dueTime: null, projectName: 'الشغل', isLate: false },
    { id: 't2', kind: 'TASK', title: 'كتابة وصف عربي لـ V500PRO', durationMinutes: 30, isDone: false, dueTime: null, projectName: 'H-Tech', isLate: false },
  ],
};

const LABELS = {
  // The column's order, which is the product's: the work of the day first,
  // then the things it feeds, then the review.
  ar: ['الرئيسية', 'المهام', 'الأهداف', 'العادات', 'المشاريع', 'المالية', 'الملاحظات', 'المراجعة الأسبوعية', 'الوارد', 'مجالات الحياة', 'التقويم', 'التنظيم', 'الإعدادات'],
  en: ['Home', 'Tasks', 'Goals', 'Habits', 'Projects', 'Finances', 'Notes', 'Weekly review', 'Inbox', 'Life areas', 'Calendar', 'Organize', 'Settings'],
} as const;

async function mock(page: import('@playwright/test').Page, locale: 'ar' | 'en') {
  await page.context().addCookies([
    { name: 'lifeos_access_token', value: 'mock_jwt_access_token', url: 'http://localhost:3000' },
  ]);
  await page.addInitScript(
    ([loc]) => {
      localStorage.setItem('lifeos_locale', loc as string);
      localStorage.setItem('lifeos_theme', 'DARK');
    },
    [locale]
  );
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'u1',
            email: 'test@lifeos.local',
            name: 'U',
            preferences: { locale, theme: 'DARK', defaultCurrency: 'EGP', weekStartsOn: 1, timezone: 'Africa/Cairo' },
          },
        }),
      });
    }
    const data = url.includes('/api/home/receipt')
      ? RECEIPT
      : {
          items: [],
          total: 0,
          date: '2026-12-15',
          priorities: [],
          overdueTasks: [],
          pendingHabits: [],
          upcomingDeadlines: [],
          completedTasksCount: 0,
          totalTasksCount: 0,
          completedHabitsCount: 0,
          totalHabitsCount: 0,
          dailyProgressPercentage: 0,
        };
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
  });
}

for (const locale of ['ar', 'en'] as const) {
  for (const width of [390, 320]) {
    test(`drawer in ${locale} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await mock(page, locale);
      await page.goto('/');

      const main = page.locator('main');
      // The shell paints before the page inside it does, so measure the shell
      // it actually has rather than racing the first paint.
      await expect(main).toBeVisible();
      const closedWidth = (await main.boundingBox())!.width;

      await page.getByRole('button', { name: /Main Navigation|التنقل الرئيسي/i }).click();
      await page.waitForTimeout(350);

      const sidebar = page.locator('.app-sidebar');
      await expect(sidebar).toBeVisible();

      // 1. Overlay, not a column: the content keeps its width behind the scrim.
      expect((await main.boundingBox())!.width, 'content width while open').toBe(closedWidth);
      await expect(page.locator('.app-sidebar-backdrop')).toBeVisible();

      // 2. Painted from the app's tokens, not the browser default surface.
      const background = await sidebar.evaluate((node) => getComputedStyle(node).backgroundColor);
      expect(background, 'drawer background').not.toBe('rgb(255, 255, 255)');
      expect(background, 'drawer background').not.toBe('rgba(0, 0, 0, 0)');

      // 3. Labels follow the locale, and none of them truncates.
      const labels = await sidebar.locator('nav a span').allTextContents();
      expect(labels).toEqual([...LABELS[locale]]);

      const clipped = await sidebar.locator('nav a span, .app-sidebar-action span').evaluateAll((nodes) =>
        nodes
          .filter((node) => node.scrollWidth > node.clientWidth + 1)
          .map((node) => node.textContent ?? '')
      );
      expect(clipped, 'labels clipped by their container').toEqual([]);
    });
  }
}

test('the drawer floats above the page and can be dismissed', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mock(page, 'ar');
  await page.goto('/');

  await page.getByRole('button', { name: /Main Navigation|التنقل الرئيسي/i }).click();
  const sidebar = page.locator('.app-sidebar');
  const zIndex = await sidebar.evaluate((node) => Number(getComputedStyle(node).zIndex));
  expect(zIndex).toBeGreaterThan(0);

  await page.locator('.app-sidebar-backdrop').click({ position: { x: 20, y: 400 } });
  await expect(sidebar).toHaveAttribute('data-open', 'false');
});
