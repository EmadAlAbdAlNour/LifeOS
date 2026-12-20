// Life OS — Theme and language (end-to-end)
// Standards: FR-I18N-001, FR-I18N-002, NFR-A11Y-002
//
// The language control sits at the foot of the navigation column, and on a phone
// in the drawer behind the menu button. Both paths matter: the choice a reader
// makes now, and the choice a returning reader already made.

import { test, expect } from '@playwright/test';
import dashboard from './home-dashboard.fixture.json';

type Locale = 'en' | 'ar';

async function mockApp(page: import('@playwright/test').Page, initial: { locale: Locale; theme: 'LIGHT' | 'DARK' }) {
  const preferences = { ...initial, defaultCurrency: 'EGP', weekStartsOn: 1, timezone: 'Africa/Cairo' };
  await page.context().addCookies([
    { name: 'lifeos_access_token', value: 'mock_jwt_access_token', url: 'http://localhost:3000' },
  ]);
  await page.route('**/api/**', (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes('/api/auth/me')) {
      let posted: Record<string, unknown> = {};
      try {
        posted = (request.postDataJSON() as Record<string, unknown>) ?? {};
      } catch {
        posted = {};
      }
      if (request.method() === 'PATCH') Object.assign(preferences, posted);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'usr_mock_123',
            email: 'test@lifeos.local',
            name: 'Life OS User',
            preferences,
          },
        }),
      });
    }
    if (url.includes('/api/home/dashboard')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: dashboard.data }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: {} }),
    });
  });
}

test.describe('Theme & Localization Integration (M6.1, M6.9)', () => {
  test('switches language from the navigation column and mirrors the page', async ({ page }) => {
    await mockApp(page, { locale: 'en', theme: 'LIGHT' });
    await page.goto('/');

    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', 'en');
    await expect(html).toHaveAttribute('dir', 'ltr');

    const language = page.locator('.home-sidebar-action:visible').filter({ hasText: /English|العربية/ }).first();
    await expect(language).toBeVisible();
    await expect(async () => {
      await language.click();
      await expect(html).toHaveAttribute('dir', 'rtl', { timeout: 2000 });
    }).toPass({ timeout: 15000 });
    await expect(html).toHaveAttribute('lang', 'ar');
    await expect(page.locator('body')).toContainText(/الرئيسية|المهام/);

    // And back, from the control that now offers English.
    const back = page.locator('.home-sidebar-action:visible').filter({ hasText: /English|العربية/ }).first();
    await expect(async () => {
      await back.click();
      await expect(html).toHaveAttribute('dir', 'ltr', { timeout: 2000 });
    }).toPass({ timeout: 15000 });
    await expect(html).toHaveAttribute('lang', 'en');
  });

  test('a returning reader keeps the language they chose', async ({ page }) => {
    await mockApp(page, { locale: 'ar', theme: 'LIGHT' });
    await page.addInitScript(() => localStorage.setItem('lifeos_locale', 'ar'));
    await page.goto('/');

    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', 'ar');
    await expect(html).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('body')).toContainText(/الرئيسية|المهام/);
  });

  test('the phone drawer carries the same control', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockApp(page, { locale: 'en', theme: 'LIGHT' });
    await page.goto('/');

    const html = page.locator('html');
    await expect(html).toHaveAttribute('dir', 'ltr');

    // The column is behind the menu button at phone width.
    const menu = page.getByRole('button', { name: /navigation|القائمة/i }).first();
    await menu.click();
    const language = page.locator('.home-sidebar-action:visible').filter({ hasText: /English|العربية/ }).first();
    await expect(language).toBeVisible();
    await expect(async () => {
      await language.click();
      await expect(html).toHaveAttribute('dir', 'rtl', { timeout: 2000 });
    }).toPass({ timeout: 15000 });
    await expect(html).toHaveAttribute('lang', 'ar');
  });

  test('cycles the theme through light, dark and system', async ({ page }) => {
    await mockApp(page, { locale: 'en', theme: 'LIGHT' });
    await page.addInitScript(() => localStorage.setItem('lifeos_theme', 'LIGHT'));
    await page.goto('/');

    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'light');

    const themeBtn = page.getByRole('button', { name: /light|dark|system|فاتح|داكن|النظام/i }).first();
    await expect(themeBtn).toBeVisible();
    // One button cycles the theme. Dark is always one press away from light,
    // and the cycle comes back to light inside three more presses whatever the
    // machine's own preference is set to.
    await themeBtn.click();
    await expect(html).toHaveAttribute('data-theme', 'dark');

    let state = await html.getAttribute('data-theme');
    for (let press = 0; press < 3 && state !== 'light'; press++) {
      await themeBtn.click();
      await expect
        .poll(async () => html.getAttribute('data-theme'), { timeout: 5000 })
        .not.toBe(state);
      state = await html.getAttribute('data-theme');
    }
    expect(state).toBe('light');
  });
});
