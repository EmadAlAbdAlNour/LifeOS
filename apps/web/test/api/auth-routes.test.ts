import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { POST as registerHandler } from '../../src/app/api/auth/register/route';
import { POST as loginHandler } from '../../src/app/api/auth/login/route';
import { POST as logoutHandler } from '../../src/app/api/auth/logout/route';
import { POST as refreshHandler } from '../../src/app/api/auth/refresh/route';
import { GET as meHandler, PATCH as patchMeHandler } from '../../src/app/api/auth/me/route';
import { db } from '@lifeos/database';
import { hashPassword } from '../../src/lib/auth/password';
import { createAccessToken } from '../../src/lib/auth/jwt';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../../src/lib/auth/cookies';

vi.mock('@lifeos/database', () => {
  return {
    db: {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
      userPreferences: {
        create: vi.fn(),
        upsert: vi.fn(),
      },
      financeCategory: {
        createMany: vi.fn(),
      },
      refreshToken: {
        create: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      rateLimit: {
        findUnique: vi.fn(),
        upsert: vi.fn(),
        update: vi.fn(),
      },
      $transaction: vi.fn(),
    },
  };
});

describe('Authentication Route Handlers Integration', () => {
  const ORIGINAL_ENV = process.env;
  const TEST_SECRET = 'a-super-secret-key-that-is-at-least-32-characters-long!';

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = {
      ...ORIGINAL_ENV,
      JWT_SECRET: TEST_SECRET,
      RATE_LIMIT_HASH_SECRET: TEST_SECRET,
    };
    vi.mocked(db.$transaction).mockImplementation(async (cb: any) => {
      if (typeof cb === 'function') {
        return cb(db);
      }
      return cb;
    });
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  describe('POST /api/auth/register', () => {
    it('successfully registers user with hashed password and sets HttpOnly cookies', async () => {
      vi.mocked(db.user.findUnique).mockResolvedValueOnce(null);

      const createdUser = {
        id: 'usr-new-1',
        email: 'newuser@example.com',
        passwordHash: 'mock-hash',
        name: 'New User',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const createdPrefs = {
        id: 'pref-1',
        userId: createdUser.id,
        locale: 'en',
        theme: 'SYSTEM',
        defaultCurrency: 'USD',
        weekStartsOn: 1,
        timezone: 'UTC',
        updatedAt: new Date(),
      };

      vi.mocked(db.$transaction).mockImplementation(async () => {
        return { ...createdUser, preferences: createdPrefs };
      });
      vi.mocked(db.refreshToken.create).mockResolvedValueOnce({} as any);

      const req = new Request('https://lifeos.internal/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'NewUser@example.com', // test email normalization
          password: 'Password123!',
          name: 'New User',
        }),
      });

      const res = await registerHandler(req);
      expect(res.status).toBe(201);

      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.user.email).toBe('newuser@example.com');
      expect(json.data.user.passwordHash).toBeUndefined(); // never expose password hash!
      expect(json.data.tokens.accessToken).toBeDefined();
      expect(json.data.tokens.refreshToken).toBeDefined();

      // Check cookie headers
      const accessCookie = res.cookies.get(ACCESS_COOKIE_NAME);
      expect(accessCookie?.value).toBe(json.data.tokens.accessToken);
      expect(accessCookie?.httpOnly).toBe(true);

      const refreshCookie = res.cookies.get(REFRESH_COOKIE_NAME);
      expect(refreshCookie?.value).toBe(json.data.tokens.refreshToken);
      expect(refreshCookie?.httpOnly).toBe(true);
    });

    it('seeds the default finance categories so the first transaction can be recorded', async () => {
      vi.mocked(db.user.findUnique).mockResolvedValueOnce(null);
      vi.mocked(db.user.create).mockResolvedValueOnce({
        id: 'usr-new-2',
        email: 'seeded@example.com',
        passwordHash: 'mock-hash',
        name: 'Seeded',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never);
      vi.mocked(db.userPreferences.create).mockResolvedValueOnce({
        id: 'pref-2',
        userId: 'usr-new-2',
        locale: 'en',
        theme: 'SYSTEM',
        defaultCurrency: 'USD',
        weekStartsOn: 1,
        timezone: 'UTC',
        updatedAt: new Date(),
      } as never);
      vi.mocked(db.refreshToken.create).mockResolvedValueOnce({} as never);

      const req = new Request('https://lifeos.internal/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'seeded@example.com',
          password: 'Password123!',
          name: 'Seeded',
        }),
      });

      const res = await registerHandler(req);
      expect(res.status).toBe(201);

      expect(vi.mocked(db.financeCategory.createMany)).toHaveBeenCalledTimes(1);
      const arg = vi.mocked(db.financeCategory.createMany).mock.calls[0][0] as {
        data: Array<{ name: string; type: string; userId: string }>;
      };
      expect(arg.data).toHaveLength(7);
      expect(arg.data.every((c) => c.userId === 'usr-new-2')).toBe(true);
      expect(arg.data.filter((c) => c.type === 'EXPENSE').map((c) => c.name)).toEqual([
        'Food',
        'Transport',
        'Bills',
        'Health',
        'Other',
      ]);
      expect(arg.data.filter((c) => c.type === 'INCOME').map((c) => c.name)).toEqual([
        'Salary',
        'Other',
      ]);
    });

    it('rejects duplicate email with 409 Conflict', async () => {
      vi.mocked(db.user.findUnique).mockResolvedValueOnce({
        id: 'existing-id',
        email: 'existing@example.com',
      } as any);

      const req = new Request('https://lifeos.internal/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'existing@example.com',
          password: 'Password123!',
        }),
      });

      const res = await registerHandler(req);
      expect(res.status).toBe(409);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('CONFLICT');
    });

    it('rejects passwords exceeding 72 bytes with 400 Validation Error', async () => {
      const req = new Request('https://lifeos.internal/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'valid@example.com',
          password: 'A'.repeat(73),
        }),
      });

      const res = await registerHandler(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    it('authenticates valid credentials and returns safe user profile', async () => {
      const plainPassword = 'CorrectPassword123!';
      const hash = await hashPassword(plainPassword);

      // Rate limit allowed
      vi.mocked(db.$transaction).mockResolvedValue({
        allowed: true,
        points: 1,
        remaining: 4,
        resetAt: new Date(Date.now() + 900000),
      });

      vi.mocked(db.user.findUnique).mockResolvedValueOnce({
        id: 'usr-login-1',
        email: 'user@example.com',
        passwordHash: hash,
        name: 'Login User',
        createdAt: new Date(),
        updatedAt: new Date(),
        preferences: {
          userId: 'usr-login-1',
          locale: 'en',
          theme: 'SYSTEM',
          defaultCurrency: 'USD',
          weekStartsOn: 1,
          timezone: 'UTC',
          updatedAt: new Date(),
        },
      } as any);

      vi.mocked(db.refreshToken.create).mockResolvedValueOnce({} as any);

      const req = new Request('https://lifeos.internal/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: plainPassword,
        }),
      });

      const res = await loginHandler(req);
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.user.email).toBe('user@example.com');
      expect(json.data.user.passwordHash).toBeUndefined();
      expect(json.data.tokens.accessToken).toBeDefined();
    });

    it('rejects invalid password without revealing user existence (401)', async () => {
      const hash = await hashPassword('CorrectPassword123!');

      vi.mocked(db.$transaction).mockResolvedValue({
        allowed: true,
        points: 1,
        remaining: 4,
        resetAt: new Date(),
      });

      vi.mocked(db.user.findUnique).mockResolvedValueOnce({
        id: 'usr-login-1',
        email: 'user@example.com',
        passwordHash: hash,
      } as any);

      const req = new Request('https://lifeos.internal/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'WrongPassword!',
        }),
      });

      const res = await loginHandler(req);
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error.message).toBe('Invalid email or password');
    });

    it('rejects non-existent email with identical 401 error', async () => {
      vi.mocked(db.$transaction).mockResolvedValue({
        allowed: true,
        points: 1,
        remaining: 4,
        resetAt: new Date(),
      });

      vi.mocked(db.user.findUnique).mockResolvedValueOnce(null);

      const req = new Request('https://lifeos.internal/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'nonexistent@example.com',
          password: 'Password123!',
        }),
      });

      const res = await loginHandler(req);
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error.message).toBe('Invalid email or password');
    });
  });

  describe('POST /api/auth/logout', () => {
    it('revokes refresh token and clears auth cookies', async () => {
      vi.mocked(db.refreshToken.findUnique).mockResolvedValueOnce({
        id: 'rt-1',
        familyId: 'fam-1',
        tokenHash: 'some-hash',
      } as any);
      vi.mocked(db.refreshToken.updateMany).mockResolvedValueOnce({ count: 1 });

      const req = new Request('https://lifeos.internal/api/auth/logout', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          host: 'lifeos.internal',
          origin: 'https://lifeos.internal',
          cookie: `${REFRESH_COOKIE_NAME}=some-raw-token`,
        },
      });

      const res = await logoutHandler(req);
      expect(res.status).toBe(200);

      // Verify cookies cleared
      expect(res.cookies.get(ACCESS_COOKIE_NAME)?.value).toBe('');
      expect(res.cookies.get(REFRESH_COOKIE_NAME)?.value).toBe('');
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('successfully rotates refresh token and returns new tokens', async () => {
      const oldRawToken = 'valid-refresh-token-xyz';
      const existingRecord = {
        id: 'rt-1',
        userId: 'usr-refresh-1',
        tokenHash: 'old-hash',
        familyId: 'fam-refresh-1',
        expiresAt: new Date(Date.now() + 1000000),
        revokedAt: null,
        replacedByTokenHash: null,
      };

      vi.mocked(db.refreshToken.findUnique).mockResolvedValueOnce(existingRecord as any);
      vi.mocked(db.$transaction).mockImplementation(async (cb: any) => {
        return cb(db);
      });
      vi.mocked(db.refreshToken.updateMany).mockResolvedValueOnce({ count: 1 });
      vi.mocked(db.refreshToken.create).mockResolvedValueOnce({} as any);
      vi.mocked(db.user.findUnique).mockResolvedValueOnce({
        id: 'usr-refresh-1',
        email: 'refresh@example.com',
      } as any);

      const req = new Request('https://lifeos.internal/api/auth/refresh', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          host: 'lifeos.internal',
          origin: 'https://lifeos.internal',
        },
        body: JSON.stringify({ refreshToken: oldRawToken }),
      });

      const res = await refreshHandler(req);
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.accessToken).toBeDefined();
      expect(json.data.refreshToken).toBeDefined();
      expect(json.data.refreshToken).not.toBe(oldRawToken);
    });

    it('rejects request when refresh token is missing', async () => {
      const req = new Request('https://lifeos.internal/api/auth/refresh', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          host: 'lifeos.internal',
          origin: 'https://lifeos.internal',
        },
        body: JSON.stringify({}),
      });

      const res = await refreshHandler(req);
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('UNAUTHORIZED');
    });

    it('allows native mobile refresh when Origin and Referer headers are omitted (CLN-01 resolution)', async () => {
      const oldRawToken = 'mobile-refresh-token-123';
      const existingRecord = {
        id: 'rt-mobile-1',
        userId: 'usr-mobile-1',
        tokenHash: 'mobile-hash',
        familyId: 'fam-mobile-1',
        expiresAt: new Date(Date.now() + 1000000),
        revokedAt: null,
        replacedByTokenHash: null,
      };

      vi.mocked(db.refreshToken.findUnique).mockResolvedValueOnce(existingRecord as any);
      vi.mocked(db.$transaction).mockImplementation(async (cb: any) => cb(db));
      vi.mocked(db.refreshToken.updateMany).mockResolvedValueOnce({ count: 1 });
      vi.mocked(db.refreshToken.create).mockResolvedValueOnce({} as any);
      vi.mocked(db.user.findUnique).mockResolvedValueOnce({
        id: 'usr-mobile-1',
        email: 'mobile@example.com',
      } as any);

      // Native mobile request: NO origin, NO referer, has X-Client-Platform
      const req = new Request('https://lifeos.internal/api/auth/refresh', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          host: 'lifeos.internal',
          'x-client-platform': 'mobile-android',
        },
        body: JSON.stringify({ refreshToken: oldRawToken }),
      });

      const res = await refreshHandler(req);
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.accessToken).toBeDefined();
      expect(json.data.refreshToken).toBeDefined();
    });

    it('rejects cross-origin browser requests with mismatched Origin even with body token', async () => {
      const req = new Request('https://lifeos.internal/api/auth/refresh', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          host: 'lifeos.internal',
          origin: 'https://evil-cross-origin.com',
        },
        body: JSON.stringify({ refreshToken: 'some-token' }),
      });

      const res = await refreshHandler(req);
      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.error.code).toBe('FORBIDDEN');
    });

    it('rejects ambient cookie refresh when CSRF origin validation fails', async () => {
      const req = new Request('https://lifeos.internal/api/auth/refresh', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          host: 'lifeos.internal',
          origin: 'https://attacker.site',
          cookie: `${REFRESH_COOKIE_NAME}=cookie-token`,
        },
      });

      const res = await refreshHandler(req);
      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.error.code).toBe('FORBIDDEN');
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns current user profile for authenticated Bearer request', async () => {
      const user = { id: 'usr-me-1', email: 'me@example.com' };
      const { token } = await createAccessToken(user);

      vi.mocked(db.user.findUnique).mockResolvedValueOnce({
        id: user.id,
        email: user.email,
        name: 'Me User',
        passwordHash: 'secret-hash',
        createdAt: new Date(),
        updatedAt: new Date(),
        preferences: null,
      } as any);

      const req = new Request('https://lifeos.internal/api/auth/me', {
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      const res = await meHandler(req);
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.id).toBe(user.id);
      expect(json.data.email).toBe(user.email);
      expect(json.data.passwordHash).toBeUndefined();
    });

    it('rejects unauthenticated request with 401', async () => {
      const req = new Request('https://lifeos.internal/api/auth/me');
      const res = await meHandler(req);
      expect(res.status).toBe(401);
    });
  });

  describe('PATCH /api/auth/me', () => {
    it('successfully updates user preferences and returns updated profile', async () => {
      const user = { id: 'usr-prefs-1', email: 'prefs@example.com' };
      const { token } = await createAccessToken(user);

      vi.mocked(db.userPreferences.upsert).mockResolvedValueOnce({
        id: 'pref-1',
        userId: user.id,
        locale: 'ar',
        theme: 'DARK',
        defaultCurrency: 'SYP',
        weekStartsOn: 6,
        timezone: 'Asia/Damascus',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      vi.mocked(db.user.findUnique).mockResolvedValueOnce({
        id: user.id,
        email: user.email,
        name: 'Prefs User',
        passwordHash: 'secret-hash',
        createdAt: new Date(),
        updatedAt: new Date(),
        preferences: {
          id: 'pref-1',
          userId: user.id,
          locale: 'ar',
          theme: 'DARK',
          defaultCurrency: 'SYP',
          weekStartsOn: 6,
          timezone: 'Asia/Damascus',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      } as any);

      const req = new Request('https://lifeos.internal/api/auth/me', {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          locale: 'ar',
          theme: 'DARK',
          defaultCurrency: 'SYP',
          weekStartsOn: 6,
          timezone: 'Asia/Damascus',
        }),
      });

      const res = await patchMeHandler(req);
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.preferences.locale).toBe('ar');
      expect(json.data.preferences.theme).toBe('DARK');
      expect(json.data.preferences.defaultCurrency).toBe('SYP');
      expect(json.data.preferences.weekStartsOn).toBe(6);
      expect(json.data.preferences.timezone).toBe('Asia/Damascus');
      expect(db.userPreferences.upsert).toHaveBeenCalledWith({
        where: { userId: user.id },
        create: {
          userId: user.id,
          locale: 'ar',
          theme: 'DARK',
          defaultCurrency: 'SYP',
          weekStartsOn: 6,
          timezone: 'Asia/Damascus',
        },
        update: {
          locale: 'ar',
          theme: 'DARK',
          defaultCurrency: 'SYP',
          weekStartsOn: 6,
          timezone: 'Asia/Damascus',
        },
      });
    });

    it('rejects invalid currency in preferences update with 400', async () => {
      const user = { id: 'usr-prefs-1', email: 'prefs@example.com' };
      const { token } = await createAccessToken(user);

      const req = new Request('https://lifeos.internal/api/auth/me', {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          defaultCurrency: 'EUR', // Unsupported currency
        }),
      });

      const res = await patchMeHandler(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects invalid locale in preferences update with 400', async () => {
      const user = { id: 'usr-prefs-1', email: 'prefs@example.com' };
      const { token } = await createAccessToken(user);

      const req = new Request('https://lifeos.internal/api/auth/me', {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ locale: 'fr' }),
      });

      const res = await patchMeHandler(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects invalid theme in preferences update with 400', async () => {
      const user = { id: 'usr-prefs-1', email: 'prefs@example.com' };
      const { token } = await createAccessToken(user);

      const req = new Request('https://lifeos.internal/api/auth/me', {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ theme: 'NEON' }),
      });

      const res = await patchMeHandler(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects invalid weekStartsOn in preferences update with 400', async () => {
      const user = { id: 'usr-prefs-1', email: 'prefs@example.com' };
      const { token } = await createAccessToken(user);

      const req = new Request('https://lifeos.internal/api/auth/me', {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ weekStartsOn: 3 }),
      });

      const res = await patchMeHandler(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('VALIDATION_ERROR');
    });

    it('handles database upsert failure gracefully with 500 error', async () => {
      const user = { id: 'usr-prefs-1', email: 'prefs@example.com' };
      const { token } = await createAccessToken(user);

      vi.mocked(db.userPreferences.upsert).mockRejectedValueOnce(new Error('DB Connection Timeout'));

      const req = new Request('https://lifeos.internal/api/auth/me', {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ locale: 'ar' }),
      });

      const res = await patchMeHandler(req);
      expect(res.status).toBe(500);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('INTERNAL_ERROR');
    });

    it('rejects unauthenticated PATCH request with 401', async () => {
      const req = new Request('https://lifeos.internal/api/auth/me', {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({ locale: 'ar' }),
      });

      const res = await patchMeHandler(req);
      expect(res.status).toBe(401);
    });
  });
});
