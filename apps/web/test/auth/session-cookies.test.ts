import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';
import {
  setAuthCookies,
  clearAuthCookies,
  getCookieValue,
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
} from '../../src/lib/auth/cookies';
import {
  extractAccessToken,
  validateCsrfOrigin,
  getAuthenticatedUser,
} from '../../src/lib/auth/session';
import { createAccessToken } from '../../src/lib/auth/jwt';

describe('Auth Cookies, Session Extraction, and CSRF Protection', () => {
  const ORIGINAL_ENV = process.env;
  const TEST_SECRET = 'a-super-secret-key-that-is-at-least-32-characters-long!';

  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV, JWT_SECRET: TEST_SECRET };
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it('sets HttpOnly, SameSite=Strict cookies with deliberate expiration', () => {
    const res = NextResponse.json({ ok: true });
    setAuthCookies(res, {
      accessToken: 'acc-tok-123',
      refreshToken: 'ref-tok-456',
    });

    const accessCookie = res.cookies.get(ACCESS_COOKIE_NAME);
    expect(accessCookie).toBeDefined();
    expect(accessCookie?.value).toBe('acc-tok-123');
    expect(accessCookie?.httpOnly).toBe(true);
    expect(accessCookie?.sameSite).toBe('strict');
    expect(accessCookie?.path).toBe('/');
    expect(accessCookie?.maxAge).toBe(900); // 15m

    const refreshCookie = res.cookies.get(REFRESH_COOKIE_NAME);
    expect(refreshCookie).toBeDefined();
    expect(refreshCookie?.value).toBe('ref-tok-456');
    expect(refreshCookie?.httpOnly).toBe(true);
    expect(refreshCookie?.sameSite).toBe('strict');
    expect(refreshCookie?.path).toBe('/');
    expect(refreshCookie?.maxAge).toBe(30 * 24 * 60 * 60); // 30 days
  });

  it('clears cookies with maxAge 0 on logout', () => {
    const res = NextResponse.json({ ok: true });
    clearAuthCookies(res);

    const accessCookie = res.cookies.get(ACCESS_COOKIE_NAME);
    expect(accessCookie?.value).toBe('');
    expect(accessCookie?.maxAge).toBe(0);

    const refreshCookie = res.cookies.get(REFRESH_COOKIE_NAME);
    expect(refreshCookie?.value).toBe('');
    expect(refreshCookie?.maxAge).toBe(0);
  });

  it('correctly parses individual cookie values', () => {
    const req = new Request('https://lifeos.internal/api/auth/me', {
      headers: {
        cookie: `${ACCESS_COOKIE_NAME}=token-abc; ${REFRESH_COOKIE_NAME}=token-def; test=123`,
      },
    });

    expect(getCookieValue(req, ACCESS_COOKIE_NAME)).toBe('token-abc');
    expect(getCookieValue(req, REFRESH_COOKIE_NAME)).toBe('token-def');
    expect(getCookieValue(req, 'nonexistent')).toBeNull();
  });

  it('extracts access token from Bearer Authorization header first', () => {
    const req = new Request('https://lifeos.internal/api/auth/me', {
      headers: {
        authorization: 'Bearer mobile-bearer-token-123',
        cookie: `${ACCESS_COOKIE_NAME}=web-cookie-token-456`,
      },
    });

    const token = extractAccessToken(req);
    expect(token).toBe('mobile-bearer-token-123');
  });

  it('falls back to cookie access token when Bearer header is absent', () => {
    const req = new Request('https://lifeos.internal/api/auth/me', {
      headers: {
        cookie: `${ACCESS_COOKIE_NAME}=web-cookie-token-456; other=abc`,
      },
    });

    const token = extractAccessToken(req);
    expect(token).toBe('web-cookie-token-456');
  });

  it('enforces CSRF Origin/Referer check on cookie-authenticated mutations', () => {
    // 1. GET requests are safe
    const getReq = new Request('https://lifeos.internal/api/auth/me', {
      method: 'GET',
      headers: { host: 'lifeos.internal', origin: 'https://evil.com' },
    });
    expect(validateCsrfOrigin(getReq)).toBe(true);

    // 2. Bearer authorization is immune to cross-site cookie forgery
    const bearerPostReq = new Request('https://lifeos.internal/api/tasks', {
      method: 'POST',
      headers: {
        authorization: 'Bearer token-123',
        host: 'lifeos.internal',
        origin: 'https://evil.com',
      },
    });
    expect(validateCsrfOrigin(bearerPostReq)).toBe(true);

    // 3. Cookie POST from foreign origin is blocked
    const crossOriginPostReq = new Request('https://lifeos.internal/api/tasks', {
      method: 'POST',
      headers: {
        host: 'lifeos.internal',
        origin: 'https://evil-phishing.com',
      },
    });
    expect(validateCsrfOrigin(crossOriginPostReq)).toBe(false);

    // 4. Cookie POST from identical origin is permitted
    const validPostReq = new Request('https://lifeos.internal/api/tasks', {
      method: 'POST',
      headers: {
        host: 'lifeos.internal',
        origin: 'https://lifeos.internal',
      },
    });
    expect(validateCsrfOrigin(validPostReq)).toBe(true);
  });

  it('derives authenticated identity exclusively from verified JWT claims (anti-spoofing)', async () => {
    const legitimateUser = { id: 'legit-user-uuid', email: 'legit@example.com' };
    const { token } = await createAccessToken(legitimateUser);

    // Request attempts to inject a different userId in query / body / headers
    const req = new Request('https://lifeos.internal/api/auth/me?userId=injected-admin-uuid', {
      headers: {
        authorization: `Bearer ${token}`,
        'x-user-id': 'injected-admin-uuid',
      },
    });

    const resolvedUser = await getAuthenticatedUser(req);
    expect(resolvedUser).not.toBeNull();
    expect(resolvedUser?.id).toBe(legitimateUser.id);
    expect(resolvedUser?.email).toBe(legitimateUser.email);
    expect(resolvedUser?.id).not.toBe('injected-admin-uuid');
  });
});
