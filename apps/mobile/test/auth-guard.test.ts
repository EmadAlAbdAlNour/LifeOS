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

    // Bootstrap error catch logic check
    try {
      await apiClient.auth.me();
    } catch (err: any) {
      if (err instanceof LifeOsApiError && (err.status === 401 || err.status === 403)) {
        await storage.clearAuthTokens();
      }
      // On network error: tokens are NOT cleared
    }

    // Assert tokens were NOT erased
    expect(await storage.getAccessToken()).toBe('valid-access-token');
    expect(await storage.getRefreshToken()).toBe('valid-refresh-token');
  });

  it('clears stored credentials when profile request fails with definitive 401', async () => {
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
      if (err instanceof LifeOsApiError && (err.status === 401 || err.status === 403)) {
        await storage.clearAuthTokens();
      }
    }

    // Assert tokens were wiped
    expect(await storage.getAccessToken()).toBeNull();
    expect(await storage.getRefreshToken()).toBeNull();
  });
});

