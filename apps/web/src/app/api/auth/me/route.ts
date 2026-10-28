// Life OS — Current Authenticated User Route Handler
// Standards: NFR-SEC-002, AGENTS.md §2.2
// Response contract: UserDto

import { NextResponse } from 'next/server';
import { db } from '@lifeos/database';
import { API_ERROR_CODES, type UserDto } from '@lifeos/contracts';
import { errorResponse, successResponse } from '@/lib/api/response';
import { requireAuthenticatedUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) {
    return auth.response;
  }

  try {
    const user = await db.user.findUnique({
      where: { id: auth.user.id },
      include: { preferences: true },
    });

    if (!user) {
      return errorResponse({
        code: API_ERROR_CODES.NOT_FOUND,
        message: 'User profile not found',
        status: 404,
      });
    }

    const userData: UserDto = {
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
    };

    return successResponse(userData, 200);
  } catch {
    return errorResponse({
      code: API_ERROR_CODES.INTERNAL_ERROR,
      message: 'Failed to retrieve user profile',
      status: 500,
    });
  }
}
