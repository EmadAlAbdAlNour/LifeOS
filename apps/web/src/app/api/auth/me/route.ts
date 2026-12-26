// Life OS — Current Authenticated User Route Handler
// Standards: NFR-SEC-002, AGENTS.md §2.2
// Response contract: UserDto

import { NextResponse } from 'next/server';
import { db } from '@lifeos/database';
import { API_ERROR_CODES, type UserDto } from '@lifeos/contracts';
import { errorResponse, successResponse } from '@/lib/api/response';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { validateJson } from '@/lib/api/validate';
import { updateUserPreferencesSchema } from '@lifeos/validation';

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
            homeBlocks: (user.preferences.homeBlocks as Record<string, boolean> | null) ?? null,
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

export async function PATCH(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) {
    return auth.response;
  }

  const validation = await validateJson(request, updateUserPreferencesSchema);
  if (!validation.success) {
    return validation.response;
  }

  const { name, ...preferencesData } = validation.data;

  try {
    // The name belongs to the account, the rest to the preferences row.
    if (typeof name === 'string') {
      await db.user.update({ where: { id: auth.user.id }, data: { name } });
    }

    await db.userPreferences.upsert({
      where: { userId: auth.user.id },
      create: {
        userId: auth.user.id,
        locale: preferencesData.locale ?? 'en',
        theme: preferencesData.theme ?? 'SYSTEM',
        defaultCurrency: preferencesData.defaultCurrency ?? 'USD',
        weekStartsOn: preferencesData.weekStartsOn ?? 6,
        homeBlocks: preferencesData.homeBlocks ?? undefined,
      },
      update: {
        ...preferencesData,
        homeBlocks: preferencesData.homeBlocks === null
          ? undefined
          : preferencesData.homeBlocks,
      },
    });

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
            homeBlocks: (user.preferences.homeBlocks as Record<string, boolean> | null) ?? null,
            updatedAt: user.preferences.updatedAt.toISOString(),
          }
        : undefined,
    };

    return successResponse(userData, 200);
  } catch {
    return errorResponse({
      code: API_ERROR_CODES.INTERNAL_ERROR,
      message: 'Failed to update user preferences',
      status: 500,
    });
  }
}
