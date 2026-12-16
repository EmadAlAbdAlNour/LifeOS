import { test, expect } from '@playwright/test';

test.describe('Privacy Verification & Runtime Network Inspection (FR-DATA-002)', () => {
  const PROHIBITED_TRACKING_DOMAINS = [
    'google-analytics.com',
    'googletagmanager.com',
    'mixpanel.com',
    'sentry.io',
    'datadoghq.com',
    'segment.com',
    'segment.io',
    'hotjar.com',
    'facebook.com',
    'facebook.net',
    'doubleclick.net',
    'clarity.ms',
    'amplitude.com',
    'posthog.com',
    'logrocket.com',
    'fullstory.com',
    'bugsnag.com',
    'telemetry',
    'analytics',
  ];

  test('asserts zero outbound tracking or telemetry requests across application routes', async ({ page }) => {
    const outboundUrls: string[] = [];
    const trackingViolations: string[] = [];

    // Monitor all requests
    page.on('request', (request) => {
      const url = request.url();
      outboundUrls.push(url);

      for (const domain of PROHIBITED_TRACKING_DOMAINS) {
        if (url.includes(domain)) {
          trackingViolations.push(url);
        }
      }
    });

    // Mock auth for dashboard routes
    await page.route('**/api/auth/me', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: 'usr_mock_123',
            email: 'test@lifeos.local',
            name: 'Life OS User',
            role: 'USER',
            preferences: { locale: 'en', theme: 'LIGHT', defaultCurrency: 'USD', weekStartsOn: 1, timezone: 'UTC' },
          },
        }),
      });
    });

    await page.route('**/api/**', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [] }),
      });
    });

    // Navigate through multiple routes
    const routesToTest = ['/login', '/register', '/', '/tasks', '/projects', '/goals', '/habits', '/finances', '/notes', '/settings'];

    for (const route of routesToTest) {
      await page.goto(route);
      await page.waitForLoadState('domcontentloaded');
    }

    // Verify no tracking violations occurred
    expect(trackingViolations).toHaveLength(0);

    // Verify all requests are local to application host
    for (const url of outboundUrls) {
      expect(url.startsWith('http://localhost') || url.startsWith('http://127.0.0.1')).toBe(true);
    }
  });
});
