// Life OS — User Registration Route Handler
// Standards: NFR-SEC-001, NFR-SEC-002, NFR-VAL-002, NFR-VAL-003

import { NextResponse } from 'next/server';
import { db } from '@lifeos/database';
import { registerSchema } from '@lifeos/validation';
import {
  API_ERROR_CODES,
  DEFAULT_FINANCE_CATEGORIES,
  type AuthResponseDto,
} from '@lifeos/contracts';
import { errorResponse, successResponse } from '@/lib/api/response';
import { validateJson } from '@/lib/api/validate';
import { hashPassword } from '@/lib/auth/password';
import { createAccessToken } from '@/lib/auth/jwt';
import { createRefreshTokenSession } from '@/lib/auth/refresh-token';
import { setAuthCookies } from '@/lib/auth/cookies';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  const validation = await validateJson(request, registerSchema);
  if (!validation.success) {
    return validation.response;
  }

  const { email, password, name, locale, defaultCurrency } = validation.data;
  const normalizedEmail = email.toLowerCase().trim();

  try {
    // 1. Check uniqueness of normalized email
    const existing = await db.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      return errorResponse({
        code: API_ERROR_CODES.CONFLICT,
        message: 'An account with this email address already exists',
        status: 409,
      });
    }

    // 2. Hash password with bcrypt cost >= 12
    const passwordHash = await hashPassword(password);

    // 3. Persist user and initial preferences in a database transaction
    const newUser = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          name: name || null,
        },
      });

      const preferences = await tx.userPreferences.create({
        data: {
          userId: user.id,
          locale: locale || 'en',
          theme: 'SYSTEM',
          defaultCurrency: defaultCurrency || 'USD',
          weekStartsOn: 1,
          timezone: 'UTC',
        },
      });

      // Seed default categories so the first transaction a new user records
      // has somewhere to point (categoryId is required and Restrict-protected).
      await tx.financeCategory.createMany({
        data: DEFAULT_FINANCE_CATEGORIES.map((category) => ({
          userId: user.id,
          name: locale === 'ar' ? category.nameAr : category.nameEn,
          type: category.type,
        })),
      });

      return {
        ...user,
        preferences,
      };
    });

    // 4. Issue refresh token session and signed JWT access token
    const refreshSession = await createRefreshTokenSession(newUser.id);
    const accessToken = await createAccessToken({
      id: newUser.id,
      email: newUser.email,
    });

    const responseData: AuthResponseDto = {
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        createdAt: newUser.createdAt.toISOString(),
        updatedAt: newUser.updatedAt.toISOString(),
        preferences: {
          userId: newUser.preferences.userId,
          locale: newUser.preferences.locale as 'en' | 'ar',
          theme: newUser.preferences.theme as 'LIGHT' | 'DARK' | 'SYSTEM',
          defaultCurrency: newUser.preferences.defaultCurrency as 'USD' | 'EGP' | 'SYP',
          weekStartsOn: newUser.preferences.weekStartsOn as 0 | 1 | 6,
          timezone: newUser.preferences.timezone,
          updatedAt: newUser.preferences.updatedAt.toISOString(),
        },
      },
      tokens: {
        accessToken: accessToken.token,
        refreshToken: refreshSession.rawRefreshToken,
        expiresIn: accessToken.expiresIn,
      },
    };

    const response = successResponse(responseData, 201);
    setAuthCookies(response, {
      accessToken: accessToken.token,
      refreshToken: refreshSession.rawRefreshToken,
    });

    return response;
  } catch {
    return errorResponse({
      code: API_ERROR_CODES.INTERNAL_ERROR,
      message: 'Failed to complete user registration',
      status: 500,
    });
  }
}
