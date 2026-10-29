import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LifeOsApiClient } from '../src/client';
import { LifeOsApiError, type TokenProvider } from '../src/types';
import { API_ERROR_CODES } from '@lifeos/contracts';

describe('LifeOsApiClient', () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockFetch = vi.fn();
  });

  const createClient = (options: {
    baseUrl?: string;
    tokenProvider?: TokenProvider;
    credentials?: RequestCredentials;
  } = {}) => {
    return new LifeOsApiClient({
      baseUrl: options.baseUrl ?? 'https://api.lifeos.internal',
      fetch: mockFetch as unknown as typeof fetch,
      tokenProvider: options.tokenProvider,
      credentials: options.credentials,
    });
  };

  it('executes successful GET request and unwraps ApiSuccessResponse', async () => {
    const client = createClient();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: { status: 'pass', timestamp: '2026-10-28T00:00:00Z' },
      }),
    });

    const res = await client.request<{ status: string }>('/api/health');
    expect(res.data).toEqual({ status: 'pass', timestamp: '2026-10-28T00:00:00Z' });
    expect(res.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.lifeos.internal/api/health',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Accept: 'application/json',
        }),
      })
    );
  });

  it('correctly appends query parameters to request URL', async () => {
    const client = createClient();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: [],
      }),
    });

    await client.get('/api/tasks', {
      params: { status: 'IN_PROGRESS', limit: 10, offset: 0, empty: undefined },
    });

    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.lifeos.internal/api/tasks?status=IN_PROGRESS&limit=10&offset=0',
      expect.any(Object)
    );
  });

  it('injects Bearer token from TokenProvider when available', async () => {
    const tokenProvider: TokenProvider = {
      getAccessToken: vi.fn().mockResolvedValue('mock-access-token-123'),
    };
    const client = createClient({ tokenProvider });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: { id: 'usr-1', email: 'user@example.com' },
      }),
    });

    await client.auth.me();

    expect(tokenProvider.getAccessToken).toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.lifeos.internal/api/auth/me',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer mock-access-token-123',
        }),
      })
    );
  });

  it('skips Bearer token injection when skipAuth is true', async () => {
    const tokenProvider: TokenProvider = {
      getAccessToken: vi.fn().mockResolvedValue('mock-token'),
    };
    const client = createClient({ tokenProvider });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: { status: 'pass' },
      }),
    });

    await client.health();

    expect(tokenProvider.getAccessToken).not.toHaveBeenCalled();
  });

  it('decodes structured ApiErrorResponse and throws LifeOsApiError', async () => {
    const client = createClient();
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: false,
        error: {
          code: API_ERROR_CODES.VALIDATION_ERROR,
          message: 'Validation failed',
          details: [{ field: 'email', code: 'INVALID_FORMAT', messageKey: 'auth.validation.invalidEmail' }],
        },
      }),
    });

    try {
      await client.auth.register({
        email: 'invalid-email',
        password: 'Password123!',
      });
      expect.unreachable('Should have thrown LifeOsApiError');
    } catch (err: unknown) {
      expect(err).toBeInstanceOf(LifeOsApiError);
      const apiErr = err as LifeOsApiError;
      expect(apiErr.status).toBe(400);
      expect(apiErr.code).toBe(API_ERROR_CODES.VALIDATION_ERROR);
      expect(apiErr.message).toBe('Validation failed');
      expect(apiErr.details).toHaveLength(1);
      expect(apiErr.getFieldDetail('email')?.messageKey).toBe('auth.validation.invalidEmail');
    }
  });

  it('invokes onAuthenticationFailed callback on 401 response', async () => {
    const onAuthFailed = vi.fn();
    const tokenProvider: TokenProvider = {
      getAccessToken: vi.fn().mockResolvedValue('expired-token'),
      onAuthenticationFailed: onAuthFailed,
    };
    const client = createClient({ tokenProvider });

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: false,
        error: {
          code: API_ERROR_CODES.UNAUTHORIZED,
          message: 'Access token expired',
        },
      }),
    });

    await expect(client.auth.me()).rejects.toThrow(LifeOsApiError);
    expect(onAuthFailed).toHaveBeenCalledTimes(1);
  });

  it('safely handles non-JSON error responses (e.g. 502 Bad Gateway text)', async () => {
    const client = createClient();
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 502,
      headers: new Headers({ 'content-type': 'text/html' }),
      text: async () => '<html><body>502 Bad Gateway</body></html>',
    });

    try {
      await client.get('/api/health');
      expect.unreachable('Should have thrown LifeOsApiError');
    } catch (err: unknown) {
      expect(err).toBeInstanceOf(LifeOsApiError);
      const apiErr = err as LifeOsApiError;
      expect(apiErr.status).toBe(502);
      expect(apiErr.message).toContain('502 Bad Gateway');
    }
  });

  it('notifies onTokensRefreshed callback when login returns tokens', async () => {
    const onTokensRefreshed = vi.fn();
    const tokenProvider: TokenProvider = {
      getAccessToken: vi.fn().mockResolvedValue(null),
      onTokensRefreshed,
    };
    const client = createClient({ tokenProvider });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: {
          user: { id: 'usr-1', email: 'test@example.com', createdAt: '', updatedAt: '' },
          tokens: { accessToken: 'new-acc-tok', refreshToken: 'new-ref-tok', expiresIn: 900 },
        },
      }),
    });

    await client.auth.login({
      email: 'test@example.com',
      password: 'Password123!',
    });

    expect(onTokensRefreshed).toHaveBeenCalledWith({
      accessToken: 'new-acc-tok',
      refreshToken: 'new-ref-tok',
      expiresIn: 900,
    });
  });

  it('sends PATCH request for auth.updatePreferences and returns user profile', async () => {
    const client = createClient();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: {
          id: 'usr-1',
          email: 'test@example.com',
          preferences: {
            locale: 'ar',
            theme: 'DARK',
            defaultCurrency: 'SYP',
          },
        },
      }),
    });

    const res = await client.auth.updatePreferences({
      locale: 'ar',
      theme: 'DARK',
      defaultCurrency: 'SYP',
    });

    expect(res.preferences?.locale).toBe('ar');
    expect(res.preferences?.theme).toBe('DARK');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.lifeos.internal/api/auth/me',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({
          locale: 'ar',
          theme: 'DARK',
          defaultCurrency: 'SYP',
        }),
      })
    );
  });
});
