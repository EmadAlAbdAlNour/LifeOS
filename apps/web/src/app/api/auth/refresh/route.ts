// Life OS — Token Refresh and Rotation Route Handler
// Standards: NFR-SEC-002, NFR-SEC-005, AGENTS.md §2.3

import { NextResponse } from 'next/server';
import { db } from '@lifeos/database';
import { API_ERROR_CODES, type AuthTokensDto } from '@lifeos/contracts';
import { errorResponse, successResponse } from '@/lib/api/response';
import { clearAuthCookies, getCookieValue, REFRESH_COOKIE_NAME, setAuthCookies } from '@/lib/auth/cookies';
import { createAccessToken } from '@/lib/auth/jwt';
import { rotateRefreshToken } from '@/lib/auth/refresh-token';
import { validateCsrfOrigin } from '@/lib/auth/session';
import { checkRateLimit, getClientIp, hashRateLimitKey } from '@/lib/auth/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  const clientIp = getClientIp(request);

  // 1. Persistent rate limiting by IP (NFR-SEC-005)
  const ipLimit = await checkRateLimit('refresh_ip', clientIp, { maxAttempts: 30, windowSeconds: 900 });
  if (!ipLimit.allowed) {
    return errorResponse({
      code: API_ERROR_CODES.RATE_LIMITED,
      message: 'Too many token refresh attempts. Please try again later.',
      status: 429,
    });
  }

  // 2. Extract refresh token: explicit JSON body (native/API client) or ambient HttpOnly cookie (web)
  let explicitRefreshToken: string | null = null;
  try {
    const body = await request.json();
    if (body && typeof body === 'object' && typeof body.refreshToken === 'string') {
      const trimmed = body.refreshToken.trim();
      if (trimmed.length > 0) {
        explicitRefreshToken = trimmed;
      }
    }
  } catch {
    // Body is optional when ambient cookie is present
  }

  let rawRefreshToken: string | null = null;

  if (explicitRefreshToken) {
    // Native / Explicit Transport:
    // When an explicit opaque refresh token is supplied in the JSON body, ambient cookies are not being used.
    // However, if a browser sends an Origin header on this request, verify that Origin matches host to prevent cross-origin abuse.
    const origin = request.headers.get('origin');
    const host = request.headers.get('host');
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          return errorResponse({
            code: API_ERROR_CODES.FORBIDDEN,
            message: 'Cross-site request validation failed (Origin mismatch)',
            status: 403,
          });
        }
      } catch {
        return errorResponse({
          code: API_ERROR_CODES.FORBIDDEN,
          message: 'Cross-site request validation failed (Invalid origin header)',
          status: 403,
        });
      }
    }

    rawRefreshToken = explicitRefreshToken;

    // Rate limit per token prefix to guard against distributed brute-force rotation attacks
    const tokenKey = hashRateLimitKey('refresh_tok', rawRefreshToken.slice(0, 16));
    const tokenLimit = await checkRateLimit('refresh_tok', tokenKey, { maxAttempts: 15, windowSeconds: 900 });
    if (!tokenLimit.allowed) {
      return errorResponse({
        code: API_ERROR_CODES.RATE_LIMITED,
        message: 'Too many refresh attempts for this token session. Please try again later.',
        status: 429,
      });
    }
  } else {
    // Ambient Cookie Transport (Web Browser):
    // Ambient credentials require strict CSRF origin validation.
    if (!validateCsrfOrigin(request)) {
      return errorResponse({
        code: API_ERROR_CODES.FORBIDDEN,
        message: 'Cross-site request validation failed (CSRF / Origin mismatch)',
        status: 403,
      });
    }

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
    // 3. Rotate refresh token with reuse detection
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

    // 4. Look up user for new access JWT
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

    // 5. Issue new access token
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
