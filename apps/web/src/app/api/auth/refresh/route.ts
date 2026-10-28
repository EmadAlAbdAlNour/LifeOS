// Life OS — Token Refresh and Rotation Route Handler
// Standards: NFR-SEC-002, AGENTS.md §2.3

import { NextResponse } from 'next/server';
import { db } from '@lifeos/database';
import { API_ERROR_CODES, type AuthTokensDto } from '@lifeos/contracts';
import { errorResponse, successResponse } from '@/lib/api/response';
import { clearAuthCookies, getCookieValue, REFRESH_COOKIE_NAME, setAuthCookies } from '@/lib/auth/cookies';
import { createAccessToken } from '@/lib/auth/jwt';
import { rotateRefreshToken } from '@/lib/auth/refresh-token';
import { validateCsrfOrigin } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  if (!validateCsrfOrigin(request)) {
    return errorResponse({
      code: API_ERROR_CODES.FORBIDDEN,
      message: 'Cross-site request validation failed (CSRF / Origin mismatch)',
      status: 403,
    });
  }

  // 1. Extract raw refresh token from request body (mobile) or cookie (web)
  let rawRefreshToken: string | null = null;

  try {
    const body = await request.json();
    if (body && typeof body === 'object' && typeof body.refreshToken === 'string') {
      rawRefreshToken = body.refreshToken;
    }
  } catch {
    // Body is optional when cookie is present
  }

  if (!rawRefreshToken) {
    rawRefreshToken = getCookieValue(request, REFRESH_COOKIE_NAME);
  }

  if (!rawRefreshToken) {
    return errorResponse({
      code: API_ERROR_CODES.UNAUTHORIZED,
      message: 'Refresh token must be provided via request body or cookie',
      status: 401,
    });
  }

  try {
    // 2. Rotate refresh token with reuse detection
    const rotation = await rotateRefreshToken(rawRefreshToken);

    if (!rotation.success) {
      const response = errorResponse({
        code: API_ERROR_CODES.UNAUTHORIZED,
        message:
          rotation.reason === 'REUSE_DETECTED'
            ? 'Refresh token reuse detected. All sessions in this family have been revoked.'
            : rotation.reason === 'EXPIRED'
              ? 'Refresh token has expired. Please sign in again.'
              : 'Invalid refresh token.',
        status: 401,
      });

      // Clear cookies on invalid refresh
      clearAuthCookies(response);
      return response;
    }

    // 3. Look up user for new access JWT
    const user = await db.user.findUnique({
      where: { id: rotation.userId },
    });

    if (!user) {
      const response = errorResponse({
        code: API_ERROR_CODES.UNAUTHORIZED,
        message: 'User account not found',
        status: 401,
      });
      clearAuthCookies(response);
      return response;
    }

    // 4. Issue new access token
    const accessToken = await createAccessToken({
      id: user.id,
      email: user.email,
    });

    const responseData: AuthTokensDto = {
      accessToken: accessToken.token,
      refreshToken: rotation.newRawRefreshToken,
      expiresIn: accessToken.expiresIn,
    };

    const response = successResponse(responseData, 200);
    setAuthCookies(response, {
      accessToken: accessToken.token,
      refreshToken: rotation.newRawRefreshToken,
    });

    return response;
  } catch {
    return errorResponse({
      code: API_ERROR_CODES.INTERNAL_ERROR,
      message: 'Failed to refresh authentication tokens',
      status: 500,
    });
  }
}
