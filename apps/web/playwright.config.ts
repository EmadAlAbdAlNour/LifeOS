import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './test/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'next start',
    port: 3000,
    reuseExistingServer: false,
    timeout: 30000,
    env: {
      DATABASE_URL: process.env.DATABASE_URL || 'postgresql://postgres@127.0.0.1:55432/lifeos_test',
      DIRECT_URL: process.env.DIRECT_URL || 'postgresql://postgres@127.0.0.1:55432/lifeos_test',
      RATE_LIMIT_HASH_SECRET: process.env.RATE_LIMIT_HASH_SECRET || 'playwright-test-rate-limit-hash-secret-minimum-32-chars!',
      JWT_SECRET: process.env.JWT_SECRET || 'playwright-test-jwt-secret-minimum-32-chars-for-tests!',
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
