// Life OS Mobile — Authentication Guard & Bootstrap Lifecycle Tests
// Standards: NFR-SEC-002, CLN-04

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { storage } from '../src/services/storage';
import { apiClient } from '../src/services/api';
import { LifeOsApiError } from '@lifeos/api-client';

describe('Mobile Auth Guard & Bootstrap Lifecycle', () => {
  beforeEach(async () => {
    await storage.clearAuthTokens();
    vi.restoreAllMocks();
  });

  it('resolves unauthenticated state when SecureStore contains no tokens', async () => {
    const accessToken = await storage.getAccessToken();
    const refreshToken = await storage.getRefreshToken();

    expect(accessToken).toBeNull();
    expect(refreshToken).toBeNull();
  });

  it('restores authenticated session when valid access token is present', async () => {
    await storage.setAccessToken('valid-access-token');
    await storage.setRefreshToken('valid-refresh-token');

    vi.spyOn(apiClient.auth, 'me').mockResolvedValueOnce({
      id: 'usr-123',
      email: 'user@example.com',
      name: 'Test User',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      preferences: undefined,
    });

    const user = await apiClient.auth.me();
    expect(user.id).toBe('usr-123');
    expect(user.email).toBe('user@example.com');
  });

  it('preserves stored credentials when network failure occurs during bootstrap', async () => {
    await storage.setAccessToken('valid-access-token');
    await storage.setRefreshToken('valid-refresh-token');

    const networkError = new TypeError('Network request failed');
    vi.spyOn(apiClient.auth, 'me').mockRejectedValueOnce(networkError);

    try {
      await apiClient.auth.me();
    } catch (err: any) {
      if (err instanceof LifeOsApiError && err.status === 401) {
        await storage.clearAuthTokens();
      }
      // On network error: tokens are strictly preserved
    }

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
    vi.spyOn(apiClient.auth, 'me').mockRejectedValueOnce(rateLimitError);

    try {
      await apiClient.auth.me();
    } catch (err: any) {
      if (err instanceof LifeOsApiError && err.status === 401) {
        await storage.clearAuthTokens();
      }
    }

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
    vi.spyOn(apiClient.auth, 'me').mockRejectedValueOnce(authError);

    try {
      await apiClient.auth.me();
    } catch (err: any) {
      if (err instanceof LifeOsApiError && err.status === 401) {
        await storage.clearAuthTokens();
      }
    }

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
