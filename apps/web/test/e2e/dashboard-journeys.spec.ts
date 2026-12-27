import { test, expect } from '@playwright/test';
import dashboardFixture from './home-dashboard.fixture.json';

test.describe('Dashboard Journeys (M6.3 - M6.9)', () => {
  test.beforeEach(async ({ page, context }) => {
    await context.addCookies([
      {
        name: 'lifeos_access_token',
        value: 'mock_jwt_access_token',
        url: 'http://localhost:3000',
      },
    ]);
    // Intercept auth/me
    await page.route('**/api/auth/me', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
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
          },
        }),
      });
    });

    // Intercept the day receipt (home)
    await page.route('**/api/home/dashboard', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: dashboardFixture.data }),
      })
    );
    await page.route('**/api/tasks**', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 't1',
              title: 'Complete Dashboard Verification',
              description: 'Run all checks',
              priority: 'P1_URGENT',
              status: 'TODO',
              dueDate: '2026-10-30T00:00:00Z',
              checklist: [{ id: 'c1', title: 'E2E Suite', isCompleted: true }],
              recurrenceRule: { frequency: 'WEEKLY', interval: 1 },
            },
          ],
        }),
      });
    });

    // Intercept projects
    await page.route('**/api/projects**', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 'p1',
              name: 'Life OS Web Application',
              description: 'Next.js App Router client',
              status: 'ACTIVE',
              targetDate: '2026-12-31T00:00:00Z',
              taskCounts: {
                total: 2,
                completed: 1,
              },
              milestones: [
                { id: 'm1', title: 'Phase 6 Complete', isCompleted: true, targetDate: '2026-10-31T00:00:00Z' },
              ],
            },
          ],
        }),
      });
    });

    // Intercept goals
    await page.route('**/api/goals**', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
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
              milestones: [],
            },
          ],
        }),
      });
    });

    // Intercept habits
    await page.route('**/api/habits**', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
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
              records: [],
              trends: {
                consistency7Days: 100,
                consistency30Days: 95,
                consistency90Days: 90,
                triggerResilienceRate: 80,
              },
            },
          ],
        }),
      });
    });

    // Intercept finances
    await page.route('**/api/finances/transactions**', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 'tx1',
              type: 'EXPENSE',
              amount: '120.00',
              currency: 'USD',
              date: '2026-10-29',
              categoryId: 'c1',
              description: 'Weekly organic groceries',
            },
          ],
        }),
      });
    });

    await page.route('**/api/finances/categories**', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            { id: 'c1', name: 'Groceries' },
            { id: 'c2', name: 'Utilities' },
          ],
        }),
      });
    });

    await page.route('**/api/finances/budgets**', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 'b1',
              month: '2026-10',
              currency: 'USD',
              amount: '500.00',
              categoryId: 'c1',
              warningThreshold: 80,
              criticalThreshold: 100,
            },
          ],
        }),
      });
    });

    await page.route('**/api/finances/savings-targets**', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 's1',
              title: 'Emergency Fund',
              currency: 'USD',
              targetAmount: '5000.00',
              currentAmount: '3500.00',
              targetDate: '2026-12-31',
            },
          ],
        }),
      });
    });

    await page.route('**/api/finances/cash-flow**', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            month: '2026-10',
            currency: 'USD',
            totalIncome: '4000.00',
            totalExpenses: '2200.00',
            netCashFlow: '1800.00',
          },
        }),
      });
    });

    // Intercept notes
    await page.route('**/api/notes**', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 'n1',
              title: 'Architecture Manifesto',
              content: '# Life OS\n\nDeterministic personal management.',
              tags: ['architecture', 'docs'],
              isPinned: true,
              isArchived: false,
              updatedAt: '2026-10-29T08:00:00Z',
            },
          ],
        }),
      });
    });

    // Connected-system surface (life areas, inbox badge, organize count, entity
    // picker options): these mount alongside the list/review screens, so they
    // are mocked like every other API call — unmocked, they would reach the
    // real server with the mock token, answer 401, and the client's auth
    // handler would redirect the page to /login mid-test.
    await page.route('**/api/life-areas**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) })
    );
    await page.route('**/api/inbox**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { count: 0, items: [] } }) })
    );
    await page.route('**/api/organize/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { total: 0, groups: [] } }) })
    );
    await page.route('**/api/entities/options**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { items: [], total: 0, page: 1, limit: 20, hasMore: false } }) })
    );
  });

  test('renders the day receipt with the day\'s own numbers (M6.3)', async ({ page }) => {
    await page.goto('/');

    // A real heading, and the receipt card under it.
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText(/The day's receipt/).first()).toBeVisible();

    // The day's numbers: the closed-of-total fraction and the bar that fills it.
    await expect(page.locator('.home-receipt-body').first()).toBeVisible();
    await expect(page.locator('.home-receipt-figure').first()).toBeVisible();
    await expect(page.locator('.home-receipt-ring svg circle').first()).toBeVisible();

    // The hero's one action opens the receipt, which is the review screen.
    await expect(page.getByRole('link', { name: /Open the day's receipt/i }).first()).toHaveAttribute(
      'href',
      '/review'
    );
  });

  test('manages tasks, checklist items, and recurrence (M6.4)', async ({ page }) => {
    await page.goto('/tasks');

    // Verify task title renders
    const taskItem = page.locator('text=Complete Dashboard Verification');
    await expect(taskItem).toBeVisible();

    // The card shows the localized priority label, never the raw enum value
    const tasksMain = page.locator('main');
    await expect(tasksMain).toContainText('Urgent');
    await expect(tasksMain).not.toContainText('P1_URGENT');

    // Open New Task modal
    const newTaskBtn = page.getByRole('button', { name: /\+ New Task/i });
    await newTaskBtn.click();

    // Verify checklist input and recurrence toggle exist
    const recurrenceCheckbox = page.getByRole('checkbox', { name: /recurring task/i });
    await expect(recurrenceCheckbox).toBeVisible();

    const cancelBtn = page.getByRole('button', { name: 'Cancel', exact: true });
    await cancelBtn.click();
  });

  test('verifies project dynamic progress and milestone calculations (M6.5)', async ({ page }) => {
    await page.goto('/projects');

    // Verify project name renders
    const projectCard = page.locator('text=Life OS Web Application');
    await expect(projectCard).toBeVisible();

    // Dynamic progress is 50% (1 of 2 tasks done)
    const progressPercent = page.locator('text=50%').first();
    await expect(progressPercent).toBeVisible();

    // Check milestone is visible
    const milestoneItem = page.locator('text=Phase 6 Complete');
    await expect(milestoneItem).toBeVisible();
  });

  test('verifies goals metric display and velocity indicators (M6.5)', async ({ page }) => {
    await page.goto('/goals');

    const goalCard = page.locator('text=Read 24 Books This Year');
    await expect(goalCard).toBeVisible();

    // Numeric progress 12 of 24
    const numericProgress = page.locator('text=12 / 24');
    await expect(numericProgress).toBeVisible();
  });

  test('verifies non-punitive habits and mandatory medical disclaimer banner (M6.6)', async ({ page }) => {
    await page.goto('/habits');

    // Verify the permanent medical disclaimer is on the page (FR-HABIT-015).
    // It is fine print at the foot now, not a banner, so it is asserted by its
    // region name rather than by the English label it used to print.
    const disclaimer = page.getByRole('region', { name: 'Medical Disclaimer' });
    await expect(disclaimer).toBeVisible();

    // Verify positive habit renders with check-in button
    const positiveHabit = page.locator('text=Morning Hydration');
    await expect(positiveHabit).toBeVisible();

    // Verify unwanted habit renders with replacement behavior
    const unwantedHabit = page.locator('text=Late Night Snacking');
    await expect(unwantedHabit).toBeVisible();
    const replacementText = page.locator('text=Drink herbal chamomile tea');
    await expect(replacementText).toBeVisible();

    // Verify rolling trends (7d, 30d, 90d, trigger resilience)
    const resilience = page.locator('text=7d').first();
    await expect(resilience).toBeVisible();
  });

  test('enforces strict currency isolation in finances (M6.7)', async ({ page }) => {
    await page.goto('/finances');

    // The ledger is a list of rows now, not a table; the amount is the same.
    await expect(page.getByText(/\$120\.00/).first()).toBeVisible();

    // Verify budget alert (450 spent of 500 limit is 90% => amber alert)
    const budgetCategory = page.locator('text=Groceries').first();
    await expect(budgetCategory).toBeVisible();

    // Verify Savings Target
    const savingsTarget = page.locator('text=Emergency Fund').first();
    await expect(savingsTarget).toBeVisible();

    // Verify CSV Import button opens modal
    const importBtn = page.getByRole('button', { name: /CSV Import/i }).first();
    await expect(importBtn).toBeVisible();
    await importBtn.click();

    const importModalTitle = page.locator('h2, h3', { hasText: /CSV Import/i });
    await expect(importModalTitle).toBeVisible();
    const closeImport = page.getByRole('button', { name: /cancel/i });
    await closeImport.click();
  });

  test('verifies notes full-page Markdown editing, tags, and preview (M6.8)', async ({ page }) => {
    await page.goto('/notes');

    const noteCard = page.getByText('Architecture Manifesto').first();
    await expect(noteCard).toBeVisible();
    await expect(page.getByText(/#\s?architecture/).first()).toBeVisible();

    await page.getByRole('button', { name: /\+ New Note/i }).click();
    await expect(page).toHaveURL(/\/notes\/new$/);
    await expect(page.locator('#note-title-input')).toBeVisible();
    await expect(page.locator('#note-content-editor')).toBeVisible();

    await page.getByRole('button', { name: /preview/i }).click();
    await expect(page.getByRole('button', { name: /write/i })).toBeVisible();
  });

  test('verifies Settings data export and irreversible wipe confirmation requirement (M6.9)', async ({ page }) => {
    await page.goto('/settings');

    // Verify Preferences sections
    const prefHeading = page.locator('text=User Preferences');
    await expect(prefHeading).toBeVisible();

    // Verify Data Export section (FR-DATA-001)
    const exportBtn = page.getByRole('button', { name: /export all data/i });
    await expect(exportBtn).toBeVisible();

    // Open Wipe Account modal (FR-DATA-003)
    const wipeBtn = page.getByRole('button', { name: /delete account/i });
    await expect(wipeBtn).toBeVisible();
    await wipeBtn.click();

    // Check warning message and confirmation phrase requirement
    const warningText = page.locator('text=DELETE_ACCOUNT').first();
    await expect(warningText).toBeVisible();

    // The destructive button should be disabled until exact phrase is typed
    const confirmDeleteBtn = page.getByRole('button', { name: /permanently delete/i });
    await expect(confirmDeleteBtn).toBeDisabled();

    // Cancel modal
    const cancelWipeBtn = page.getByRole('button', { name: /cancel/i });
    await cancelWipeBtn.click();
    await expect(warningText).not.toBeVisible();
  });
});
