// Life OS — User Login Route Handler
// Standards: NFR-SEC-001, NFR-SEC-002, NFR-SEC-005, NFR-VAL-002, NFR-VAL-003

import { NextResponse } from 'next/server';
import { db } from '@lifeos/database';
import { loginSchema } from '@lifeos/validation';
import { API_ERROR_CODES, type AuthResponseDto } from '@lifeos/contracts';
import { errorResponse, successResponse } from '@/lib/api/response';
import { validateJson } from '@/lib/api/validate';
import { verifyPassword } from '@/lib/auth/password';
import { createAccessToken } from '@/lib/auth/jwt';
import { createRefreshTokenSession } from '@/lib/auth/refresh-token';
import { setAuthCookies } from '@/lib/auth/cookies';
import { checkRateLimit, getClientIp } from '@/lib/auth/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  const validation = await validateJson(request, loginSchema);
  if (!validation.success) {
    return validation.response;
  }

  const { email, password } = validation.data;
  const normalizedEmail = email.toLowerCase().trim();
  const clientIp = getClientIp(request);

  try {
    // 1. Persistent rate limiting (NFR-SEC-005) on IP and Email
    // Same reasoning as the account window below: a phone and a browser on one
    // home network share this address, and ten attempts in a quarter of an hour
    // is ordinary use for one person. Twenty keeps the wall and stops a network
    // from being used as a guessing proxy.
    const ipLimit = await checkRateLimit('login_ip', clientIp, {
      maxAttempts: 20,
      windowSeconds: 900,
    });
    // Five attempts in a quarter of an hour locked the owner out of his own
    // single-user app: a phone and a browser on the same account reach the cap
    // while he is switching between them. Twenty is still a wall for a guessing
    // script, and the per-IP window above is the same size.
    const emailLimit = await checkRateLimit('login_email', normalizedEmail, {
      maxAttempts: 20,
      windowSeconds: 900,
    });

    if (!ipLimit.allowed || !emailLimit.allowed) {
      return errorResponse({
        code: API_ERROR_CODES.RATE_LIMITED,
        message: 'Too many login attempts. Please try again later.',
        status: 429,
      });
    }

    // 2. Fetch user and preferences
    const user = await db.user.findUnique({
      where: { email: normalizedEmail },
      include: { preferences: true },
    });

    if (!user) {
      // Reject without revealing user non-existence
      return errorResponse({
        code: API_ERROR_CODES.UNAUTHORIZED,
        message: 'Invalid email or password',
        status: 401,
      });
    }

    // 3. Verify password hash using asynchronous bcrypt API
    const isPasswordValid = await verifyPassword(password, user.passwordHash);

    if (!isPasswordValid) {
      return errorResponse({
        code: API_ERROR_CODES.UNAUTHORIZED,
        message: 'Invalid email or password',
        status: 401,
      });
    }

    // 4. Issue refresh token session and signed JWT access token
    const refreshSession = await createRefreshTokenSession(user.id);
    const accessToken = await createAccessToken({
      id: user.id,
      email: user.email,
    });

    const responseData: AuthResponseDto = {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
        preferences: user.preferences
          ? {
              userId: user.preferences.userId,
              locale: user.preferences.locale as 'en' | 'ar',
              theme: user.preferences.theme as 'LIGHT' | 'DARK' | 'SYSTEM',
              defaultCurrency: user.preferences.defaultCurrency as 'USD' | 'EGP' | 'SYP',
              weekStartsOn: user.preferences.weekStartsOn as 0 | 1 | 6,
              timezone: user.preferences.timezone,
              updatedAt: user.preferences.updatedAt.toISOString(),
            }
          : undefined,
      },
      tokens: {
        accessToken: accessToken.token,
        refreshToken: refreshSession.rawRefreshToken,
        expiresIn: accessToken.expiresIn,
      },
    };

    const response = successResponse(responseData, 200);
    setAuthCookies(response, {
      accessToken: accessToken.token,
      refreshToken: refreshSession.rawRefreshToken,
    });

    return response;
  } catch {
    return errorResponse({
      code: API_ERROR_CODES.INTERNAL_ERROR,
      message: 'Failed to process login request',
      status: 500,
    });
  }
}
