import { test, expect } from '@playwright/test';

test('sign-in with correct credentials leaves /login for the dashboard', async ({ page, context }) => {
  const email = `qa.fix.${Date.now()}@example.com`;
  const reg = await context.request.post('/api/auth/register', {
    data: { email, password: 'Password123!', name: 'QA Fix' },
  });
  expect(reg.status()).toBe(201);
  await context.clearCookies();

  await page.goto('/login');
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', 'Password123!');
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 10000 });
  console.log('URL after login:', page.url());
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
