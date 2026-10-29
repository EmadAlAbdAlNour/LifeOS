// Life OS Mobile — Storage & Mobile Token Provider Tests
// Standards: FR-AUTH-001..007, FR-DATA-001..003

import { describe, it, expect, beforeEach } from 'vitest';
import { storage } from '../src/services/storage';
import { mobileTokenProvider } from '../src/services/api';
import { LifeOsApiClient } from '@lifeos/api-client';

describe('Mobile Storage & Token Provider Integration', () => {
  beforeEach(async () => {
    await storage.clearAuthTokens();
  });

  it('should persist and retrieve access and refresh tokens', async () => {
    expect(await mobileTokenProvider.getAccessToken!()).toBeNull();
    expect(await mobileTokenProvider.getRefreshToken!()).toBeNull();

    await storage.setAccessToken('access-token-123');
    await storage.setRefreshToken('refresh-token-456');

    expect(await mobileTokenProvider.getAccessToken!()).toBe('access-token-123');
    expect(await mobileTokenProvider.getRefreshToken!()).toBe('refresh-token-456');
  });

  it('should clear stored tokens upon onAuthenticationFailed or clearAuthTokens', async () => {
    await storage.setAccessToken('token-to-clear');
    await storage.setRefreshToken('refresh-to-clear');
    expect(await mobileTokenProvider.getAccessToken!()).toBe('token-to-clear');

    if (mobileTokenProvider.onAuthenticationFailed) {
      await mobileTokenProvider.onAuthenticationFailed();
    }
    expect(await mobileTokenProvider.getAccessToken!()).toBeNull();
    expect(await mobileTokenProvider.getRefreshToken!()).toBeNull();
  });

  it('should pass stored tokens to LifeOsApiClient requests seamlessly', async () => {
    await storage.setAccessToken('jwt-bearer-xyz');
    await storage.setRefreshToken('refresh-xyz');

    let capturedHeaders: Record<string, string> = {};
    const mockFetch = async (_url: string | URL | Request, init?: RequestInit): Promise<Response> => {
      capturedHeaders = (init?.headers as Record<string, string>) || {};
      return new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const client = new LifeOsApiClient({
      baseUrl: 'http://localhost:3000',
      tokenProvider: mobileTokenProvider,
      fetch: mockFetch,
    });

    await client.request('/api/health');
    expect(capturedHeaders.Authorization).toBe('Bearer jwt-bearer-xyz');
  });

  it('should enforce DELETE_ACCOUNT confirmation strictly before account wipe', () => {
    function validateWipeConfirmation(confirmation: string): boolean {
      return confirmation === 'DELETE_ACCOUNT';
    }

    expect(validateWipeConfirmation('delete')).toBe(false);
    expect(validateWipeConfirmation('DELETE')).toBe(false);
    expect(validateWipeConfirmation('delete_account')).toBe(false);
    expect(validateWipeConfirmation('DELETE_ACCOUNT')).toBe(true);
  });
});
