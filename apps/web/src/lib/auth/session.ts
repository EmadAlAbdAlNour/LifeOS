// Life OS — Authenticated Identity and Session Verification
// Standards: NFR-SEC-002, AGENTS.md §2.2

import { API_ERROR_CODES, type ApiErrorResponse } from '@lifeos/contracts';
import { NextResponse } from 'next/server';
import { errorResponse } from '../api/response';
import { ACCESS_COOKIE_NAME, getCookieValue } from './cookies';
import { verifyAccessToken, type AccessTokenPayload } from './jwt';

export interface AuthenticatedUser {
  readonly id: string;
  readonly email: string;
}

export type AuthContextResult =
  | { authenticated: true; user: AuthenticatedUser }
  | { authenticated: false; response: NextResponse<ApiErrorResponse> };

/**
 * Extracts the access token from either the Bearer Authorization header (mobile)
 * or the HttpOnly access cookie (web).
 */
export function extractAccessToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization') || request.headers.get('Authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  const cookieToken = getCookieValue(request, ACCESS_COOKIE_NAME);
  if (cookieToken) return cookieToken;

  return null;
}

/**
 * Validates request Origin/Referer for cookie-authenticated state-changing requests.
 * Standard: AGENTS.md §2.3, NFR-SEC-002
 */
export function validateCsrfOrigin(request: Request): boolean {
  // If authorization was Bearer token, CSRF does not apply (custom header)
  const authHeader = request.headers.get('authorization');
  if (authHeader?.toLowerCase().startsWith('bearer ')) {
    return true;
  }

  // Safe HTTP methods do not require CSRF origin validation
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const origin = request.headers.get('origin');
  const host = request.headers.get('host');

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        return true;
      }
    } catch {
      return false;
    }
  }

  // Fallback to Referer header if Origin is omitted
  const referer = request.headers.get('referer');
  if (referer && host) {
    try {
      const refererHost = new URL(referer).host;
      if (refererHost === host) {
        return true;
      }
    } catch {
      return false;
    }
  }

  // In development environments with missing origin/referer (e.g. tests or direct requests)
  if (process.env.NODE_ENV !== 'production' && !origin && !referer) {
    return true;
  }

  return false;
}

/**
 * Resolves the authenticated user from the request.
 * Returns the authenticated identity or null.
 */
export async function getAuthenticatedUser(request: Request): Promise<AuthenticatedUser | null> {
  const token = extractAccessToken(request);
  if (!token) return null;

  try {
    const payload: AccessTokenPayload = await verifyAccessToken(token);
    return {
      id: payload.sub,
      email: payload.email,
    };
  } catch {
    return null;
  }
}

/**
 * Enforces authenticated identity on protected API route handlers.
 * Returns the verified user identity or a standardized 401 error response.
 */
export async function requireAuthenticatedUser(request: Request): Promise<AuthContextResult> {
  if (!validateCsrfOrigin(request)) {
    return {
      authenticated: false,
      response: errorResponse({
        code: API_ERROR_CODES.FORBIDDEN,
        message: 'Cross-site request validation failed (CSRF / Origin mismatch)',
        status: 403,
      }),
    };
  }

  const user = await getAuthenticatedUser(request);

  if (!user) {
    return {
      authenticated: false,
      response: errorResponse({
        code: API_ERROR_CODES.UNAUTHORIZED,
        message: 'Authentication required. Valid access token must be provided via Bearer header or cookie.',
        status: 401,
      }),
    };
  }

  return {
    authenticated: true,
    user,
  };
}
