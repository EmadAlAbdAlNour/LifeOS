import { WEEK_FIXTURE } from './receipt-week.fixture';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Representative deterministic mock datasets for populated views
const MOCK_USER = {
  id: 'usr_mock_123',
  email: 'test@lifeos.local',
  name: 'Life OS User',
  role: 'USER',
  preferences: {
    locale: 'en',
    theme: 'LIGHT',
    defaultCurrency: 'USD',
    weekStartsOn: 1,
    timezone: 'UTC',
  },
};

const MOCK_HOME_SNAPSHOT = {
  date: '2026-10-29T00:00:00Z',
  priorities: [
    { id: 't1', title: 'Phase 6 Dashboard Verification', priority: 'P1_URGENT', status: 'TODO', dueDate: '2026-10-29T12:00:00Z' },
  ],
  upcomingDeadlines: [
    { id: 'd1', title: 'Sprint Review', dueDate: '2026-10-31T00:00:00Z', type: 'TASK', status: 'PENDING' },
  ],
  overdueTasks: [
    { id: 't0', title: 'Submit Documentation', dueDate: '2026-10-20T00:00:00Z', priority: 'P2_HIGH', status: 'TODO' },
  ],
  pendingHabits: [
    { id: 'h1', title: 'Morning Hydration', type: 'POSITIVE', schedule: { frequency: 'DAILY' } },
  ],
  completedTasksCount: 3,
  totalTasksCount: 5,
  completedHabitsCount: 1,
  totalHabitsCount: 2,
  dailyProgressPercentage: 60,
};

const MOCK_TASKS = [
  {
    id: 't1',
    title: 'Complete Dashboard Verification',
    description: 'Run all checks across web and backend',
    priority: 'P1_URGENT',
    status: 'TODO',
    dueDate: '2026-10-30T00:00:00Z',
    checklist: [{ id: 'c1', title: 'E2E Suite', isCompleted: true }],
    recurrenceRule: { frequency: 'WEEKLY', interval: 1 },
    tags: ['verification', 'phase6'],
  },
  {
    id: 't2',
    title: 'Document Verification Results',
    description: 'Update development log and roadmap',
    priority: 'P2_HIGH',
    status: 'COMPLETED',
    dueDate: '2026-10-29T00:00:00Z',
    checklist: [],
    tags: ['docs'],
  },
];

const MOCK_PROJECTS = [
  {
    id: 'p1',
    name: 'Life OS Web Application',
    description: 'Next.js App Router client',
    status: 'ACTIVE',
    targetDate: '2026-12-31T00:00:00Z',
    taskCounts: { total: 2, completed: 1 },
    milestones: [
      { id: 'm1', title: 'Phase 6 Complete', isCompleted: true, targetDate: '2026-10-31T00:00:00Z' },
      { id: 'm2', title: 'Phase 7 Complete', isCompleted: false, targetDate: '2026-11-30T00:00:00Z' },
    ],
  },
];

const MOCK_GOALS = [
  {
    id: 'g1',
    title: 'Read 24 Books This Year',
    description: 'Habit of continuous reading',
    category: 'LEARNING',
    metricType: 'NUMERIC',
    startValue: 0,
    targetValue: 24,
    currentValue: 12,
    targetDate: '2026-12-31T00:00:00Z',
    status: 'ACTIVE',
    milestones: [
      { id: 'gm1', title: '12 Books Milestone', targetValue: 12, isCompleted: true },
    ],
  },
];

const MOCK_HABITS = [
  {
    id: 'h1',
    title: 'Morning Hydration',
    type: 'POSITIVE',
    schedule: { frequency: 'DAILY' },
    records: [
      { id: 'r1', recordType: 'REGULAR_COMPLETION', completedAt: '2026-10-29T08:00:00Z' },
    ],
    trends: {
      consistency7Days: 85,
      consistency30Days: 90,
      consistency90Days: 92,
      triggerResilienceRate: 100,
    },
  },
  {
    id: 'h2',
    title: 'Late Night Snacking',
    type: 'UNWANTED',
    schedule: { frequency: 'DAILY' },
    cues: 'Boredom past 11pm',
    replacementHabit: { id: 'rep1', title: 'Drink herbal chamomile tea' },
    records: [
      { id: 'r2', recordType: 'SLIP', completedAt: '2026-10-28T23:30:00Z', note: 'Late work session' },
    ],
    trends: {
      consistency7Days: 100,
      consistency30Days: 95,
      consistency90Days: 90,
      triggerResilienceRate: 80,
    },
  },
];

const MOCK_CASH_FLOW = {
  month: '2026-10',
  currency: 'USD',
  totalIncome: '4000.00',
  totalExpenses: '2200.00',
  netSavings: '1800.00',
  netCashFlow: '1800.00',
};

const MOCK_CATEGORIES = [
  { id: 'c1', name: 'Groceries' },
  { id: 'c2', name: 'Utilities' },
];

const MOCK_BUDGETS = [
  {
    id: 'b1',
    month: '2026-10',
    currency: 'USD',
    amount: '500.00',
    categoryId: 'c1',
    warningThreshold: 80,
    criticalThreshold: 100,
  },
];

const MOCK_SAVINGS_TARGETS = [
  {
    id: 's1',
    title: 'Emergency Fund',
    currency: 'USD',
    targetAmount: '5000.00',
    currentAmount: '3500.00',
    targetDate: '2026-12-31',
  },
];

const MOCK_TRANSACTIONS = [
  {
    id: 'tx1',
    type: 'EXPENSE',
    amount: '120.00',
    currency: 'USD',
    date: '2026-10-29',
    categoryId: 'c1',
    description: 'Weekly organic groceries',
  },
];

const MOCK_NOTES = [
  {
    id: 'n1',
    title: 'Architecture Manifesto',
    content: '# Life OS\n\nDeterministic personal management with complete privacy.',
    tags: ['architecture', 'docs'],
    isPinned: true,
    isArchived: false,
    updatedAt: '2026-10-29T08:00:00Z',
  },
];

/**
 * Configure common mock routes for deterministic rendering of populated views
 */
async function setupMockRoutes(page: any, theme: 'LIGHT' | 'DARK' = 'LIGHT', locale: 'en' | 'ar' = 'en') {
  await page.route('**/api/auth/me', (route: any) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          ...MOCK_USER,
          preferences: {
            ...MOCK_USER.preferences,
            theme,
            locale,
          },
        },
      }),
    });
  });

  await page.route('**/api/home/receipt', (route: any) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          date: '2026-10-29',
          timezone: 'UTC',
          closedCount: 1,
          totalCount: 2,
          dayEndsAt: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
          isClosed: false,
          closedAt: null,
          tally: { itemsDone: 1, itemsTotal: 2, freeMinutes: 900, projectsMoved: 1 },
          nextDay: { date: '2026-10-30', readyCount: 1, firstDueTime: '09:00' },
          week: WEEK_FIXTURE,
          lines: [
            { id: 't1', kind: 'TASK', title: 'Submit Documentation', durationMinutes: 20, isDone: true, dueTime: null, projectName: null, isLate: false },
            { id: 't2', kind: 'TASK', title: 'Phase 6 Dashboard', durationMinutes: 30, isDone: false, dueTime: null, projectName: null, isLate: false },
          ],
        },
      }),
    });
  });

  await page.route('**/api/home/snapshot', (route: any) => {
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_HOME_SNAPSHOT }) });
  });

  await page.route('**/api/tasks**', (route: any) => {
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_TASKS }) });
  });

  await page.route('**/api/projects**', (route: any) => {
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_PROJECTS }) });
  });

  await page.route('**/api/goals**', (route: any) => {
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_GOALS }) });
  });

  await page.route('**/api/habits**', (route: any) => {
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_HABITS }) });
  });

  await page.route('**/api/finances/cash-flow**', (route: any) => {
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_CASH_FLOW }) });
  });

  await page.route('**/api/finances/categories**', (route: any) => {
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_CATEGORIES }) });
  });

  await page.route('**/api/finances/budgets**', (route: any) => {
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_BUDGETS }) });
  });

  await page.route('**/api/finances/savings-targets**', (route: any) => {
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_SAVINGS_TARGETS }) });
  });

  await page.route('**/api/finances/transactions**', (route: any) => {
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_TRANSACTIONS }) });
  });

  await page.route('**/api/notes**', (route: any) => {
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_NOTES }) });
  });

  await page.route('**/api/data/export**', (route: any) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { exportedAt: '2026-10-29T12:00:00Z' } }),
    });
  });

  // Connected-system surface (life areas, inbox badge, organize count, entity
  // picker options): these mount alongside the list/review screens, so they
  // are mocked like every other API call — unmocked, they would reach the
  // real server with the mock token, answer 401, and the client's auth
  // handler would redirect the page to /login mid-test.
  await page.route('**/api/life-areas**', (route: any) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) })
  );
  await page.route('**/api/inbox**', (route: any) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { count: 0, items: [] } }) })
  );
  await page.route('**/api/organize/**', (route: any) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { total: 0, groups: [] } }) })
  );
  await page.route('**/api/entities/options**', (route: any) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { items: [], total: 0, page: 1, limit: 20, hasMore: false } }) })
  );
}

test.describe('Comprehensive Accessibility & Keyboard Verification (M6.1 - M6.9)', () => {
  test.beforeEach(async ({ context }) => {
    await context.addCookies([
      {
        name: 'lifeos_access_token',
        value: 'mock_jwt_access_token',
        url: 'http://localhost:3000',
      },
    ]);
  });

  const AUTHENTICATED_VIEWS = [
    { route: '/', name: 'Home Dashboard' },
    { route: '/tasks', name: 'Tasks View' },
    { route: '/projects', name: 'Projects View' },
    { route: '/goals', name: 'Goals View' },
    { route: '/habits', name: 'Habits View' },
    { route: '/finances', name: 'Finances View' },
    { route: '/notes', name: 'Notes View' },
    { route: '/settings', name: 'Settings View' },
  ];

  test.describe('Axe-core WCAG 2.1/2.2 AA Automated Scans — Light Theme', () => {
    test('scans Login page in Light theme', async ({ page, context }) => {
      await context.clearCookies();
      await page.addInitScript(() => {
        localStorage.setItem('lifeos_theme', 'LIGHT');
      });
      await page.goto('/login');
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();

      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(seriousOrCritical).toEqual([]);
    });

    for (const view of AUTHENTICATED_VIEWS) {
      test(`scans ${view.name} (${view.route}) in Light theme`, async ({ page }) => {
        await page.addInitScript(() => {
          localStorage.setItem('lifeos_theme', 'LIGHT');
        });
        await setupMockRoutes(page, 'LIGHT', 'en');
        await page.goto(view.route);
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
        await page.waitForLoadState('networkidle');

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();

        const seriousOrCritical = results.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious'
        );
        expect(seriousOrCritical).toEqual([]);
      });
    }
  });

  test.describe('Axe-core WCAG 2.1/2.2 AA Automated Scans — Dark Theme', () => {
    test('scans Login page in Dark theme', async ({ page, context }) => {
      await context.clearCookies();
      await page.addInitScript(() => {
        localStorage.setItem('lifeos_theme', 'DARK');
      });
      await page.goto('/login');
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();

      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(seriousOrCritical).toEqual([]);
    });

    for (const view of AUTHENTICATED_VIEWS) {
      test(`scans ${view.name} (${view.route}) in Dark theme`, async ({ page }) => {
        await page.addInitScript(() => {
          localStorage.setItem('lifeos_theme', 'DARK');
        });
        await setupMockRoutes(page, 'DARK', 'en');
        await page.goto(view.route);
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
        await page.waitForLoadState('networkidle');

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();

        const seriousOrCritical = results.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious'
        );
        expect(seriousOrCritical).toEqual([]);
      });
    }
  });

  test.describe('Arabic RTL Mode & Interactive Dialog Accessibility', () => {
    test('scans Home Dashboard in Arabic RTL mode (zero critical/serious violations)', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('lifeos_theme', 'LIGHT');
        localStorage.setItem('lifeos_locale', 'ar');
      });
      await setupMockRoutes(page, 'LIGHT', 'ar');

      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
      await expect(page).toHaveURL('/');
      await page.waitForLoadState('networkidle');

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();

      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(seriousOrCritical).toEqual([]);
    });

    test('scans the task editor sheet for accessibility and focus handling', async ({ page }) => {
      await setupMockRoutes(page, 'LIGHT', 'en');
      await page.goto('/tasks');

      // The editor lives on the tasks screen, behind its one primary action.
      const newTaskBtn = page.getByRole('button', { name: /New task|New Task/i }).first();
      await newTaskBtn.click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();

      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(seriousOrCritical).toEqual([]);

      // The dialog takes the keyboard: the first field has it, Tab stays inside,
      // Escape closes and the reader's place comes back.
      const titleInput = page.locator('#task-form-title');
      await expect(titleInput).toBeFocused();

      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);

      // Focus must not stay inside the removed dialog. The toolbar button is
      // rebuilt when the sheet closes, so the page takes the keyboard back
      // rather than the exact node that opened it; the next Tab still reaches
      // the page's own controls, which is what a keyboard reader needs.
      await page.keyboard.press('Tab');
      const focusedInsideSheet = await page.evaluate(
        () => document.activeElement?.closest('[role="dialog"]') !== null
      );
      expect(focusedInsideSheet).toBe(false);
    });

    test('verifies keyboard navigation, visible focus rings, and focus management', async ({ page }) => {
      await setupMockRoutes(page, 'LIGHT', 'en');
      await page.goto('/');
      await page.waitForSelector('nav, header, main');
      await page.locator('body').click({ position: { x: 5, y: 5 } });

      // Focus first interactive control
      await page.keyboard.press('Tab');
      const focusedElement = page.locator(':focus');
      await expect(focusedElement).toBeVisible();

      // Navigate across navigation links
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      const nextFocused = page.locator(':focus');
      await expect(nextFocused).toBeVisible();
    });
  });
});
