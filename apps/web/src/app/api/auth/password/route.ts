// Life OS — Change Password Route Handler
// Standards: NFR-SEC-002
//
// The current password is required: an unlocked phone is not proof of who is
// holding it. Every other session is signed out when the password changes,
// because a password change is what a person does when they think someone else
// has it.

import { NextResponse } from 'next/server';
import { db } from '@lifeos/database';
import { API_ERROR_CODES } from '@lifeos/contracts';
import { changePasswordSchema } from '@lifeos/validation';
import { errorResponse, successResponse } from '@/lib/api/response';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { validateJson } from '@/lib/api/validate';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { hashRefreshToken } from '@/lib/auth/refresh-token';
import { REFRESH_COOKIE_NAME } from '@/lib/auth/cookies';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) {
    return auth.response;
  }

  const validation = await validateJson(request, changePasswordSchema);
  if (!validation.success) {
    return validation.response;
  }

  const { currentPassword, newPassword } = validation.data;

  try {
    const user = await db.user.findUnique({ where: { id: auth.user.id } });
    if (!user) {
      return errorResponse({
        code: API_ERROR_CODES.NOT_FOUND,
        message: 'User profile not found',
        status: 404,
      });
    }

    const currentIsRight = await verifyPassword(currentPassword, user.passwordHash);
    if (!currentIsRight) {
      return errorResponse({
        code: API_ERROR_CODES.UNAUTHORIZED,
        message: 'Current password is not correct',
        status: 401,
      });
    }

    const passwordHash = await hashPassword(newPassword);
    await db.user.update({ where: { id: user.id }, data: { passwordHash } });

    // Sign out every other session, and keep this one: the reader who just
    // proved the old password should not be thrown back to the sign-in screen.
    const cookieStore = await cookies();
    const rawRefresh = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
    const keepHash = rawRefresh ? hashRefreshToken(rawRefresh) : null;

    await db.refreshToken.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
        ...(keepHash ? { tokenHash: { not: keepHash } } : {}),
      },
      data: { revokedAt: new Date() },
    });

    return successResponse({ changed: true }, 200);
  } catch {
    return errorResponse({
      code: API_ERROR_CODES.INTERNAL_ERROR,
      message: 'Failed to change the password',
      status: 500,
    });
  }
}
