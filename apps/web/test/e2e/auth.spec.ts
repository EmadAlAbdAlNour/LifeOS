import { test, expect } from '@playwright/test';

test.describe('Authentication Navigation & Form Validation (M6.2)', () => {
  test('validates required fields on login form', async ({ page }) => {
    await page.goto('/login');

    // Click submit without entering values
    const submitBtn = page.getByRole('button', { name: /sign in/i });
    await submitBtn.click();

    // Validation error alerts should appear
    const alerts = page.getByRole('alert');
    await expect(alerts.first()).toBeVisible();
  });

  test('navigates between login and register pages', async ({ page }) => {
    await page.goto('/login');

    const registerLink = page.getByRole('link', { name: /create an account/i });
    await expect(registerLink).toBeVisible();
    await registerLink.click();

    await expect(page).toHaveURL(/\/register/);
    const registerHeading = page.locator('h1');
    await expect(registerHeading).toHaveText(/create an account/i);

    const loginLink = page.getByRole('link', { name: /sign in/i });
    await expect(loginLink).toBeVisible();
    await loginLink.click();

    await expect(page).toHaveURL(/\/login/);
  });

  test('validates password confirmation match on register form', async ({ page }) => {
    await page.goto('/register');

    const nameInput = page.locator('input[type="text"]');
    const emailInput = page.locator('input[type="email"]');
    const passwordInputs = page.locator('input[type="password"]');

    await nameInput.fill('Test User');
    await emailInput.fill('test@example.com');
    await passwordInputs.nth(0).fill('SecurePassword123!');
    await passwordInputs.nth(1).fill('MismatchPassword456!');

    const submitBtn = page.getByRole('button', { name: /create account/i });
    await submitBtn.click();

    const mismatchAlert = page.locator('text=Passwords do not match');
    await expect(mismatchAlert).toBeVisible();
  });
});
