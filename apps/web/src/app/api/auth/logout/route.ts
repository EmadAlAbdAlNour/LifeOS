// Life OS — User Logout Route Handler
// Standards: NFR-SEC-002, AGENTS.md §2.3

import { NextResponse } from 'next/server';
import { clearAuthCookies, getCookieValue, REFRESH_COOKIE_NAME } from '@/lib/auth/cookies';
import { revokeRefreshToken } from '@/lib/auth/refresh-token';
import { validateCsrfOrigin } from '@/lib/auth/session';
import { errorResponse, successResponse } from '@/lib/api/response';
import { API_ERROR_CODES } from '@lifeos/contracts';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  if (!validateCsrfOrigin(request)) {
    return errorResponse({
      code: API_ERROR_CODES.FORBIDDEN,
      message: 'Cross-site request validation failed (CSRF / Origin mismatch)',
      status: 403,
    });
  }

  // 1. Extract refresh token from request body (mobile) or cookie (web)
  let rawRefreshToken: string | null = null;

  try {
    const body = await request.json();
    if (body && typeof body === 'object' && typeof body.refreshToken === 'string') {
      rawRefreshToken = body.refreshToken;
    }
  } catch {
    // Body is optional on logout
  }

  if (!rawRefreshToken) {
    rawRefreshToken = getCookieValue(request, REFRESH_COOKIE_NAME);
  }

  // 2. Revoke token family if token was present
  if (rawRefreshToken) {
    try {
      await revokeRefreshToken(rawRefreshToken);
    } catch {
      // Continue to clear cookies even if DB revocation failed
    }
  }

  // 3. Clear HttpOnly cookies on response
  const response = successResponse({ message: 'Logged out successfully' }, 200);
  clearAuthCookies(response);
  return response;
}
