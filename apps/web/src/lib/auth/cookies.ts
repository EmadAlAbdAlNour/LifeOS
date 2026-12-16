// Life OS — HTTP Cookie Management for Web Client
// Standards: NFR-SEC-002, AGENTS.md §2.3

import type { NextResponse } from 'next/server';
import { ACCESS_TOKEN_EXPIRES_IN_SECONDS } from './jwt';
import { REFRESH_TOKEN_EXPIRATION_DAYS } from './refresh-token';

export const ACCESS_COOKIE_NAME = 'lifeos_access_token';
export const REFRESH_COOKIE_NAME = 'lifeos_refresh_token';

const isProduction = process.env.NODE_ENV === 'production';

export const ACCESS_COOKIE_OPTIONS = {
  name: ACCESS_COOKIE_NAME,
  httpOnly: true,
  secure: isProduction,
  sameSite: 'strict' as const,
  path: '/',
  maxAge: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
};

export const REFRESH_COOKIE_OPTIONS = {
  name: REFRESH_COOKIE_NAME,
  httpOnly: true,
  secure: isProduction,
  sameSite: 'strict' as const,
  path: '/',
  maxAge: REFRESH_TOKEN_EXPIRATION_DAYS * 24 * 60 * 60,
};

/**
 * Sets HttpOnly, Secure, SameSite=Strict authentication cookies on a NextResponse.
 */
export function setAuthCookies(
  response: NextResponse,
  tokens: { accessToken: string; refreshToken?: string }
): void {
  response.cookies.set(ACCESS_COOKIE_NAME, tokens.accessToken, ACCESS_COOKIE_OPTIONS);

  if (tokens.refreshToken) {
    response.cookies.set(REFRESH_COOKIE_NAME, tokens.refreshToken, REFRESH_COOKIE_OPTIONS);
  }
}

/**
 * Clears authentication cookies upon user logout.
 */
export function clearAuthCookies(response: NextResponse): void {
  response.cookies.set(ACCESS_COOKIE_NAME, '', {
    ...ACCESS_COOKIE_OPTIONS,
    maxAge: 0,
    expires: new Date(0),
  });

  response.cookies.set(REFRESH_COOKIE_NAME, '', {
    ...REFRESH_COOKIE_OPTIONS,
    maxAge: 0,
    expires: new Date(0),
  });
}

/**
 * Extracts a cookie value from an incoming Request.
 */
export function getCookieValue(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) return null;

  const cookies = cookieHeader.split(';').map((c) => c.trim());
  for (const cookie of cookies) {
    const [key, ...val] = cookie.split('=');
    if (key === name) {
      return decodeURIComponent(val.join('='));
    }
  }

  return null;
}
