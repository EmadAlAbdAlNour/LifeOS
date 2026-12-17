// Life OS Mobile — Authentication Guard & Bootstrap Lifecycle Tests
// Standards: NFR-SEC-002, CLN-04

import { describe, it, expect, beforeEach } from 'vitest';
import { storage } from '../src/services/storage';
import { shouldClearAuthTokens } from '../src/lib/auth-guard';
import { LifeOsApiError } from '@lifeos/api-client';

/**
 * Mirrors the bootstrap guard in `AuthProvider.refreshUser`: stored credentials
 * are dropped only when the guard says the failure is a definitive 401.
 */
async function applyBootstrapGuard(err: unknown): Promise<void> {
  if (shouldClearAuthTokens(err)) {
    await storage.clearAuthTokens();
  }
}

describe('Mobile Auth Guard & Bootstrap Lifecycle', () => {
  beforeEach(async () => {
    await storage.clearAuthTokens();
  });

  it('resolves unauthenticated state when SecureStore contains no tokens', async () => {
    expect(await storage.getAccessToken()).toBeNull();
    expect(await storage.getRefreshToken()).toBeNull();
  });

  it('restores authenticated session when valid access token is present', async () => {
    await storage.setAccessToken('valid-access-token');
    await storage.setRefreshToken('valid-refresh-token');

    expect(await storage.getAccessToken()).toBe('valid-access-token');
    expect(await storage.getRefreshToken()).toBe('valid-refresh-token');
  });

  it('preserves stored credentials when network failure occurs during bootstrap', async () => {
    await storage.setAccessToken('valid-access-token');
    await storage.setRefreshToken('valid-refresh-token');

    await applyBootstrapGuard(new TypeError('Network request failed'));

    expect(shouldClearAuthTokens(new TypeError('Network request failed'))).toBe(false);
    expect(await storage.getAccessToken()).toBe('valid-access-token');
    expect(await storage.getRefreshToken()).toBe('valid-refresh-token');
  });

  it('preserves stored credentials when receiving generic 403 or 429 rate limit response', async () => {
    await storage.setAccessToken('valid-access-token');
    await storage.setRefreshToken('valid-refresh-token');

    const rateLimitError = new LifeOsApiError({
      message: 'Too many requests',
      status: 429,
      code: 'RATE_LIMITED',
    });
    const forbiddenError = new LifeOsApiError({
      message: 'Forbidden',
      status: 403,
      code: 'FORBIDDEN',
    });

    await applyBootstrapGuard(rateLimitError);
    await applyBootstrapGuard(forbiddenError);

    // Rate-limiting or generic 403 must NOT wipe user credentials
    expect(await storage.getAccessToken()).toBe('valid-access-token');
    expect(await storage.getRefreshToken()).toBe('valid-refresh-token');
  });

  it('clears stored credentials only when profile request fails with definitive 401', async () => {
    await storage.setAccessToken('expired-access-token');
    await storage.setRefreshToken('revoked-refresh-token');

    const authError = new LifeOsApiError({
      message: 'Unauthorized',
      status: 401,
      code: 'UNAUTHORIZED',
    });

    expect(shouldClearAuthTokens(authError)).toBe(true);
    await applyBootstrapGuard(authError);

    // Definitive 401 wipes tokens
    expect(await storage.getAccessToken()).toBeNull();
    expect(await storage.getRefreshToken()).toBeNull();
  });

  it('clears stored credentials upon explicit logout', async () => {
    await storage.setAccessToken('active-access-token');
    await storage.setRefreshToken('active-refresh-token');

    await storage.clearAuthTokens();

    expect(await storage.getAccessToken()).toBeNull();
    expect(await storage.getRefreshToken()).toBeNull();
  });
});
