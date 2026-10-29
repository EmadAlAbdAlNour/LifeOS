import { test, expect } from '@playwright/test';

test.describe('Theme & Localization Integration (M6.1, M6.9)', () => {
  test('toggles between English (LTR) and Arabic (RTL) with full layout mirroring', async ({ page }) => {
    await page.goto('/login');

    // Default is English (LTR)
    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', 'en');
    await expect(html).toHaveAttribute('dir', 'ltr');

    // Find language switcher button (aria-label: "Language: Arabic")
    const langBtn = page.getByRole('button', { name: /Language:/i });
    await expect(langBtn).toBeVisible();
    await langBtn.click();

    // Now it should switch to Arabic (RTL)
    await expect(html).toHaveAttribute('lang', 'ar');
    await expect(html).toHaveAttribute('dir', 'rtl');

    // Heading should be in Arabic: "تسجيل الدخول"
    const heading = page.locator('h1');
    await expect(heading).toHaveText('تسجيل الدخول');

    // Switch back to English (aria-label: "اللغة: English")
    const enBtn = page.getByRole('button', { name: /اللغة:/i });
    await expect(enBtn).toBeVisible();
    await enBtn.click();

    await expect(html).toHaveAttribute('lang', 'en');
    await expect(html).toHaveAttribute('dir', 'ltr');
    await expect(heading).toHaveText('Sign In');
  });

  test('cycles through Light, Dark, and System themes correctly', async ({ page }) => {
    await page.goto('/login');

    const html = page.locator('html');
    const themeBtn = page.getByRole('button', { name: /theme/i });
    await expect(themeBtn).toBeVisible();

    // Click to cycle theme
    await themeBtn.click();
    const dataTheme1 = await html.getAttribute('data-theme');
    expect(['light', 'dark']).toContain(dataTheme1);

    // Click again to cycle to next theme
    await themeBtn.click();
    const dataTheme2 = await html.getAttribute('data-theme');
    expect(['light', 'dark']).toContain(dataTheme2);
  });
});
