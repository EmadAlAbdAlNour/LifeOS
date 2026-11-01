// Life OS — API Client Automatic Token Refresh & Single-Flight Concurrency Tests
// Standards: NFR-SEC-002, NFR-ERR-001, CLN-01, CLN-02

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LifeOsApiClient } from '../src/client';
import { LifeOsApiError, type TokenProvider } from '../src/types';

describe('LifeOsApiClient Automatic Token Refresh and Single-Flight Coordination', () => {
  let mockFetch: ReturnType<typeof vi.fn>;
  let tokenProvider: TokenProvider;
  let client: LifeOsApiClient;

  beforeEach(() => {
    mockFetch = vi.fn();
    tokenProvider = {
      getAccessToken: vi.fn().mockResolvedValue('initial-expired-access-token'),
      getRefreshToken: vi.fn().mockResolvedValue('valid-stored-refresh-token'),
      onTokensRefreshed: vi.fn().mockResolvedValue(undefined),
      onAuthenticationFailed: vi.fn().mockResolvedValue(undefined),
    };

    client = new LifeOsApiClient({
      baseUrl: 'https://api.lifeos.internal',
      fetch: mockFetch as any,
      tokenProvider,
    });
  });

  it('detects 401 on authenticated request, executes refresh, and replays request with new token', async () => {
    // 1st call: GET /api/tasks -> 401 Unauthorized
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Token expired' },
      }),
    });

    // 2nd call: POST /api/auth/refresh -> 200 OK with new tokens
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: {
          accessToken: 'fresh-new-access-token',
          refreshToken: 'rotated-refresh-token',
          expiresIn: 900,
        },
      }),
    });

    // 3rd call: replayed GET /api/tasks with new token -> 200 OK
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: [{ id: 'task-1', title: 'Test Task' }],
      }),
    });

    const result = await client.request<Array<{ id: string; title: string }>>('/api/tasks');

    expect(result.status).toBe(200);
    expect(result.data).toEqual([{ id: 'task-1', title: 'Test Task' }]);

    // Verify calls
    expect(mockFetch).toHaveBeenCalledTimes(3);

    // Call 1: initial request with initial token
    const firstCallHeaders = mockFetch.mock.calls[0][1].headers;
    expect(firstCallHeaders.Authorization).toBe('Bearer initial-expired-access-token');

    // Call 2: refresh request with stored refresh token
    const refreshCall = mockFetch.mock.calls[1];
    expect(refreshCall[0]).toBe('https://api.lifeos.internal/api/auth/refresh');
    expect(JSON.parse(refreshCall[1].body)).toEqual({ refreshToken: 'valid-stored-refresh-token' });

    // Call 3: replayed request with fresh access token
    const replayedHeaders = mockFetch.mock.calls[2][1].headers;
    expect(replayedHeaders.Authorization).toBe('Bearer fresh-new-access-token');

    // Token callback invoked
    expect(tokenProvider.onTokensRefreshed).toHaveBeenCalledWith({
      accessToken: 'fresh-new-access-token',
      refreshToken: 'rotated-refresh-token',
      expiresIn: 900,
    });
    expect(tokenProvider.onAuthenticationFailed).not.toHaveBeenCalled();
  });

  it('coordinates concurrent 401s into a single-flight refresh without race conditions', async () => {
    // Both parallel requests fail with 401
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
    });
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
    });

    // Refresh response (takes time to simulate inflight promise)
    mockFetch.mockImplementationOnce(
      () =>
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                ok: true,
                status: 200,
                headers: new Headers({ 'content-type': 'application/json' }),
                json: async () => ({
                  success: true,
                  data: {
                    accessToken: 'coalesced-access-token',
                    refreshToken: 'coalesced-refresh-token',
                    expiresIn: 900,
                  },
                }),
              }),
            50
          )
        )
    );

    // Replay 1
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: true, data: { endpoint: 'tasks' } }),
    });

    // Replay 2
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: true, data: { endpoint: 'habits' } }),
    });

    // Trigger parallel calls
    const [tasksRes, habitsRes] = await Promise.all([
      client.request<{ endpoint: string }>('/api/tasks'),
      client.request<{ endpoint: string }>('/api/habits'),
    ]);

    expect(tasksRes.data).toEqual({ endpoint: 'tasks' });
    expect(habitsRes.data).toEqual({ endpoint: 'habits' });

    // Exactly 5 fetch calls: 2 initial + 1 refresh + 2 replays
    expect(mockFetch).toHaveBeenCalledTimes(5);

    // Assert that /api/auth/refresh was only called exactly ONCE
    const refreshCalls = mockFetch.mock.calls.filter(
      (c) => c[0] === 'https://api.lifeos.internal/api/auth/refresh'
    );
    expect(refreshCalls).toHaveLength(1);

    expect(tokenProvider.onTokensRefreshed).toHaveBeenCalledTimes(1);
    expect(tokenProvider.onAuthenticationFailed).not.toHaveBeenCalled();
  });

  it('triggers onAuthenticationFailed only on definitive 401 refresh failure', async () => {
    // 1st call: GET /api/tasks -> 401
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
    });

    // 2nd call: POST /api/auth/refresh -> 401 Refresh token revoked
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Refresh token reuse detected' },
      }),
    });

    await expect(client.request('/api/tasks')).rejects.toThrow(LifeOsApiError);

    expect(tokenProvider.onAuthenticationFailed).toHaveBeenCalledTimes(1);
  });

  it('does NOT trigger onAuthenticationFailed on generic 403 or 429 responses', async () => {
    // 1st call: GET /api/tasks -> 401
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
    });

    // 2nd call: POST /api/auth/refresh -> 429 Too Many Requests (rate-limited)
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 429,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many refresh attempts' },
      }),
    });

    await expect(client.request('/api/tasks')).rejects.toThrow(LifeOsApiError);

    // Rate-limiting or generic 403 must NOT erase valid user credentials!
    expect(tokenProvider.onAuthenticationFailed).not.toHaveBeenCalled();
  });

  it('does NOT trigger onAuthenticationFailed during temporary network or server failures on refresh', async () => {
    // 1st call: GET /api/tasks -> 401
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
    });

    // 2nd call: POST /api/auth/refresh -> network failure
    mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch (offline)'));

    await expect(client.request('/api/tasks')).rejects.toThrow('Failed to fetch');

    // Crucial safety rule: temporary failure must NOT clear stored credentials!
    expect(tokenProvider.onAuthenticationFailed).not.toHaveBeenCalled();
  });

  it('prevents infinite retry loops if the replayed request also returns 401', async () => {
    // 1st call: GET /api/tasks -> 401
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
    });

    // 2nd call: POST /api/auth/refresh -> 200 OK
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: { accessToken: 'new-token', refreshToken: 'new-refresh', expiresIn: 900 },
      }),
    });

    // 3rd call: replayed GET /api/tasks -> STILL returns 401 (e.g. server-side revoked user account)
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: false, error: { code: 'UNAUTHORIZED', message: 'User disabled' } }),
    });

    await expect(client.request('/api/tasks')).rejects.toThrow(LifeOsApiError);

    // Exactly 3 calls: initial + refresh + single replay. No infinite loop!
    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(tokenProvider.onAuthenticationFailed).toHaveBeenCalledTimes(1);
  });
});
