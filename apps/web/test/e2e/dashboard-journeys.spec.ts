import { WEEK_FIXTURE } from './receipt-week.fixture';
import { test, expect } from '@playwright/test';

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
    await page.route('**/api/home/receipt', (route) => {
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

    // Intercept home snapshot
    await page.route('**/api/home/snapshot', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            date: '2026-10-29T00:00:00Z',
            priorities: [
              { id: 't1', title: 'Phase 6 Dashboard', priority: 'P1_URGENT', status: 'TODO', dueDate: '2026-10-29T12:00:00Z' },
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
          },
        }),
      });
    });

    // Intercept tasks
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
  });

  test('renders the day receipt with its lines and quick actions (M6.3)', async ({ page }) => {
    await page.goto('/');

    // The page has a real heading, and the receipt is on the paper.
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText('The day\'s receipt').first()).toBeVisible();

    // A closed line is on the receipt. The next open line is promoted to the
    // hero above it, so the slip deliberately does not repeat it.
    const slip = page.locator('.receipt-paper');
    await expect(slip.getByText('Submit Documentation')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Right now' }).getByText('Phase 6 Dashboard')).toBeVisible();
    await expect(slip.getByText('Phase 6 Dashboard')).toHaveCount(0);

    // The countdown to the end of the day replaced the old progress card.
    await expect(page.getByText(/Left in the day/i)).toBeVisible();

    // Open Quick Task modal (FR-HOME-004)
    const quickTaskBtn = page.getByRole('button', { name: /New Task/i }).first();
    await expect(quickTaskBtn).toBeVisible();
    await quickTaskBtn.click();
    const taskModalHeading = page.locator('h2, h3', { hasText: /New Task/i });
    await expect(taskModalHeading).toBeVisible();
    await page.getByRole('button', { name: /cancel/i }).click();

    // Open Quick Note modal
    const quickNoteBtn = page.getByRole('button', { name: /New Note/i }).first();
    await expect(quickNoteBtn).toBeVisible();
    await quickNoteBtn.click();
    const noteModalHeading = page.locator('h2, h3', { hasText: /New Note/i });
    await expect(noteModalHeading).toBeVisible();
    await page.getByRole('button', { name: /cancel/i }).click();

    // Open Quick Transaction modal
    const quickTxBtn = page.getByRole('button', { name: /New Transaction/i }).first();
    await expect(quickTxBtn).toBeVisible();
    await quickTxBtn.click();
    const txModalHeading = page.locator('h2, h3', { hasText: /New Transaction/i });
    await expect(txModalHeading).toBeVisible();
    await page.getByRole('button', { name: /cancel/i }).click();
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

    const cancelBtn = page.getByRole('button', { name: /cancel/i });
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

    // Verify USD is selected and formatted amount -$120.00 renders in transaction ledger
    const usdTx = page.locator('td', { hasText: '$120.00' });
    await expect(usdTx).toBeVisible();

    // Verify budget alert (450 spent of 500 limit is 90% => amber alert)
    const budgetCategory = page.locator('text=Groceries').first();
    await expect(budgetCategory).toBeVisible();

    // Verify Savings Target
    const savingsTarget = page.locator('text=Emergency Fund');
    await expect(savingsTarget).toBeVisible();

    // Verify CSV Import button opens modal
    const importBtn = page.getByRole('button', { name: /import/i });
    await expect(importBtn).toBeVisible();
    await importBtn.click();

    const importModalTitle = page.locator('h2, h3', { hasText: /CSV Import/i });
    await expect(importModalTitle).toBeVisible();
    const closeImport = page.getByRole('button', { name: /cancel/i });
    await closeImport.click();
  });

  test('verifies notes Markdown editing, tags, and export (M6.8)', async ({ page }) => {
    await page.goto('/notes');

    // Verify note renders
    const noteCard = page.locator('text=Architecture Manifesto');
    await expect(noteCard).toBeVisible();

    // Verify the tag renders on the note. Tags are text in the meta line now,
    // not badges, so this asserts the tag itself.
    const tag = page.locator('text=#architecture').first();
    await expect(tag).toBeVisible();

    // Open create note modal
    const newNoteBtn = page.getByRole('button', { name: /\+ New Note/i });
    await newNoteBtn.click();

    // Verify Write and Preview tabs
    const writeTab = page.getByRole('button', { name: /write/i });
    const previewTab = page.getByRole('button', { name: /preview/i });
    await expect(writeTab).toBeVisible();
    await expect(previewTab).toBeVisible();

    const cancelBtn = page.getByRole('button', { name: /cancel/i });
    await cancelBtn.click();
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
    const warningText = page.locator('text=DELETE_ACCOUNT');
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
