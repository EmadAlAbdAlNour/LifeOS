// Life OS — Shell at phone width (end-to-end)
// Standards: NFR-A11Y-002, NFR-A11Y-005
//
// Below the tablet breakpoint the sidebar is a drawer: the page gets the full
// width, the header menu opens it, and it closes on navigation or a backdrop
// tap. Above the breakpoint nothing changes.

import { test, expect } from '@playwright/test';
import dashboard from './home-dashboard.fixture.json';
import weekly from './review-weekly.fixture.json';

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };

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
  await page.route('**/api/home/dashboard', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: dashboard.data }) })
  );
  await page.route('**/api/review/weekly**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: weekly.data }) })
  );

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

    // The receipt card uses the width it was given.
    const receipt = page.locator('.home-receipt-body').first();
    await expect(receipt).toBeVisible();
    const receiptBox = await receipt.boundingBox();
    expect(receiptBox!.width).toBeGreaterThan(280);
  });

  test('the header menu opens the drawer, and navigation closes it', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await mockUser(page);
    await page.goto('/');

    await page.getByRole('button', { name: /Main Navigation/i }).click();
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

    await page.getByRole('button', { name: /Main Navigation/i }).click();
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

    const statCard = page.locator('.ui-card').filter({ hasText: 'What actually happened' }).first();
    const cardBox = await statCard.boundingBox();
    expect(cardBox!.width).toBeGreaterThan(280);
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
    expect(box!.width).toBeGreaterThanOrEqual(200);
    expect(box!.x).toBeLessThanOrEqual(1);

    // It is visible without opening anything.
    await expect(sidebar).toBeVisible();
    await expect(page.locator('.app-sidebar-backdrop')).toHaveCount(0);
  });
});
