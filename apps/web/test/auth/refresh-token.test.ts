import { describe, it, expect, vi } from 'vitest';
import {
  generateRawRefreshToken,
  hashRefreshToken,
  calculateRefreshTokenExpiry,
  rotateRefreshToken,
  revokeRefreshToken,
  createRefreshTokenSession,
} from '../../src/lib/auth/refresh-token';
import type { PrismaClient } from '@lifeos/database';

describe('Refresh Token Lifecycle, Rotation, and Family Revocation', () => {
  it('generates high-entropy raw refresh token and deterministic SHA-256 hash', () => {
    const raw1 = generateRawRefreshToken();
    const raw2 = generateRawRefreshToken();
    expect(raw1).not.toBe(raw2);
    expect(raw1.length).toBeGreaterThanOrEqual(40);

    const hash1a = hashRefreshToken(raw1);
    const hash1b = hashRefreshToken(raw1);
    expect(hash1a).toBe(hash1b);
    expect(hash1a).toMatch(/^[0-9a-f]{64}$/); // 64 hex chars
    expect(hash1a).not.toBe(raw1);
  });

  it('calculates 30-day expiration window', () => {
    const before = Date.now() + 29 * 24 * 60 * 60 * 1000;
    const expiry = calculateRefreshTokenExpiry();
    const after = Date.now() + 31 * 24 * 60 * 60 * 1000;

    expect(expiry.getTime()).toBeGreaterThan(before);
    expect(expiry.getTime()).toBeLessThan(after);
  });

  it('creates refresh token session with a new familyId', async () => {
    let persistedRecord: any = null;
    const mockPrisma = {
      refreshToken: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          persistedRecord = { id: 'rt-1', ...data };
          return persistedRecord;
        }),
      },
    } as unknown as PrismaClient;

    const session = await createRefreshTokenSession('usr-1', mockPrisma);

    expect(session.rawRefreshToken).toBeDefined();
    expect(session.tokenHash).toBe(hashRefreshToken(session.rawRefreshToken));
    expect(session.familyId).toBeDefined();
    expect(mockPrisma.refreshToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'usr-1',
        tokenHash: session.tokenHash,
        familyId: session.familyId,
      }),
    });
  });

  it('rotates refresh token and issues successor within same family', async () => {
    const rawInitial = generateRawRefreshToken();
    const initialHash = hashRefreshToken(rawInitial);
    const familyId = 'family-alpha-123';
    const futureExpiry = new Date(Date.now() + 1000000);

    const records = new Map<string, any>([
      [
        initialHash,
        {
          id: 'rt-initial',
          userId: 'usr-1',
          tokenHash: initialHash,
          familyId,
          expiresAt: futureExpiry,
          revokedAt: null,
          replacedByTokenHash: null,
        },
      ],
    ]);

    const mockPrisma = {
      refreshToken: {
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.tokenHash) return records.get(where.tokenHash) || null;
          if (where.id) return [...records.values()].find((r) => r.id === where.id) || null;
          return null;
        }),
        updateMany: vi.fn().mockImplementation(async ({ where, data }) => {
          let count = 0;
          for (const rec of records.values()) {
            const matchesId = !where.id || rec.id === where.id;
            const matchesFamily = !where.familyId || rec.familyId === where.familyId;
            const matchesRevoked = where.revokedAt === null ? rec.revokedAt === null : true;
            const matchesReplaced = where.replacedByTokenHash === null ? rec.replacedByTokenHash === null : true;

            if (matchesId && matchesFamily && matchesRevoked && matchesReplaced) {
              Object.assign(rec, data);
              count++;
            }
          }
          return { count };
        }),
        create: vi.fn().mockImplementation(async ({ data }) => {
          const created = { id: `rt-${records.size + 1}`, revokedAt: null, ...data };
          records.set(data.tokenHash, created);
          return created;
        }),
      },
      $transaction: vi.fn().mockImplementation(async (cb) => {
        return cb(mockPrisma);
      }),
    } as unknown as PrismaClient;

    const result = await rotateRefreshToken(rawInitial, mockPrisma);

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.userId).toBe('usr-1');
    expect(result.familyId).toBe(familyId);
    expect(result.newRawRefreshToken).not.toBe(rawInitial);

    // Initial record should now be marked revoked and replaced
    const oldRecord = records.get(initialHash);
    expect(oldRecord.revokedAt).toBeInstanceOf(Date);
    expect(oldRecord.replacedByTokenHash).toBe(hashRefreshToken(result.newRawRefreshToken));

    // Successor record must exist with same familyId
    const newRecord = records.get(hashRefreshToken(result.newRawRefreshToken));
    expect(newRecord).toBeDefined();
    expect(newRecord.familyId).toBe(familyId);
    expect(newRecord.revokedAt).toBeNull();
  });

  /**
   * Concurrency simulation test:
   * NOTE: This is an in-memory unit/mock concurrency simulation demonstrating that
   * conditional database updates and row-count verification (count === 0) prevent
   * dual successor issuance when two requests read the same unrevoked token simultaneously.
   * This unit simulation does NOT replace or claim to be a live PostgreSQL concurrency test.
   */
  it('prevents multiple successors under concurrent contention (unit mock simulation)', async () => {
    const rawInitial = generateRawRefreshToken();
    const initialHash = hashRefreshToken(rawInitial);
    const familyId = 'family-contention-789';
    const futureExpiry = new Date(Date.now() + 1000000);

    const records = new Map<string, any>([
      [
        initialHash,
        {
          id: 'rt-contended',
          userId: 'usr-contended',
          tokenHash: initialHash,
          familyId,
          expiresAt: futureExpiry,
          revokedAt: null,
          replacedByTokenHash: null,
        },
      ],
    ]);

    const createdSuccessors: any[] = [];

    const mockPrisma = {
      refreshToken: {
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.tokenHash) {
            const rec = records.get(where.tokenHash);
            return rec ? { ...rec } : null;
          }
          if (where.id) {
            const rec = [...records.values()].find((r) => r.id === where.id);
            return rec ? { ...rec } : null;
          }
          return null;
        }),
        updateMany: vi.fn().mockImplementation(async ({ where, data }) => {
          let count = 0;
          for (const rec of records.values()) {
            const matchesId = !where.id || rec.id === where.id;
            const matchesFamily = !where.familyId || rec.familyId === where.familyId;
            const matchesRevoked = where.revokedAt === null ? rec.revokedAt === null : true;
            const matchesReplaced = where.replacedByTokenHash === null ? rec.replacedByTokenHash === null : true;

            if (matchesId && matchesFamily && matchesRevoked && matchesReplaced) {
              Object.assign(rec, data);
              count++;
            }
          }
          return { count };
        }),
        create: vi.fn().mockImplementation(async ({ data }) => {
          const created = { id: `rt-${records.size + 1}`, revokedAt: null, ...data };
          records.set(data.tokenHash, created);
          createdSuccessors.push(created);
          return created;
        }),
      },
      $transaction: vi.fn().mockImplementation(async (cb) => {
        return cb(mockPrisma);
      }),
    } as unknown as PrismaClient;

    // Both requests fire concurrently presenting the same raw token
    const [resultA, resultB] = await Promise.all([
      rotateRefreshToken(rawInitial, mockPrisma),
      rotateRefreshToken(rawInitial, mockPrisma),
    ]);

    const successes = [resultA, resultB].filter((r) => r.success);
    const failures = [resultA, resultB].filter((r) => !r.success);

    // Exactly one request must win and succeed
    expect(successes).toHaveLength(1);
    expect(successes[0].success).toBe(true);

    // The losing request must fail with REUSE_DETECTED
    expect(failures).toHaveLength(1);
    expect(failures[0].success).toBe(false);
    if (!failures[0].success) {
      expect(failures[0].reason).toBe('REUSE_DETECTED');
    }

    // At most ONE successor token was created across both contending requests
    expect(createdSuccessors).toHaveLength(1);
    expect(mockPrisma.refreshToken.create).toHaveBeenCalledTimes(1);


    // Active tokens in the family are revoked because the losing request triggered reuse detection
    const activeTokens = [...records.values()].filter((r) => r.revokedAt === null);
    expect(activeTokens).toHaveLength(0);
  });

  it('does not create a successor token when conditional update affects zero rows', async () => {
    const rawToken = generateRawRefreshToken();
    const tokenHash = hashRefreshToken(rawToken);

    const mockPrisma = {
      refreshToken: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'rt-stale',
          userId: 'usr-1',
          tokenHash,
          familyId: 'fam-stale',
          expiresAt: new Date(Date.now() + 1000000),
          revokedAt: null,
          replacedByTokenHash: null,
        }),
        // Simulate conditional update failing (0 rows affected, e.g. concurrent race)
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: vi.fn(),
      },
      $transaction: vi.fn().mockImplementation(async (cb) => cb(mockPrisma)),
    } as unknown as PrismaClient;

    const result = await rotateRefreshToken(rawToken, mockPrisma);

    expect(result.success).toBe(false);
    // Successor creation must NEVER be attempted when updateMany affects 0 rows
    expect(mockPrisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('rejects expired refresh token without revoking the family', async () => {
    const rawToken = generateRawRefreshToken();
    const tokenHash = hashRefreshToken(rawToken);
    const familyId = 'family-expired-123';

    const mockPrisma = {
      refreshToken: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'rt-expired',
          userId: 'usr-1',
          tokenHash,
          familyId,
          expiresAt: new Date(Date.now() - 50000), // Expired in past
          revokedAt: null,
          replacedByTokenHash: null,
        }),
        updateMany: vi.fn(),
        create: vi.fn(),
      },
      $transaction: vi.fn().mockImplementation(async (cb) => cb(mockPrisma)),
    } as unknown as PrismaClient;

    const result = await rotateRefreshToken(rawToken, mockPrisma);

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.reason).toBe('EXPIRED');

    // Crucial: Expired token must NOT trigger family revocation (it is not a reuse attack)
    expect(mockPrisma.refreshToken.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('returns NOT_FOUND for unknown refresh token', async () => {
    const rawToken = generateRawRefreshToken();
    const mockPrisma = {
      refreshToken: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
      $transaction: vi.fn().mockImplementation(async (cb) => cb(mockPrisma)),
    } as unknown as PrismaClient;

    const result = await rotateRefreshToken(rawToken, mockPrisma);

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.reason).toBe('NOT_FOUND');
  });

  it('detects sequential token reuse and revokes the entire family', async () => {
    const rawToken = generateRawRefreshToken();
    const tokenHash = hashRefreshToken(rawToken);
    const familyId = 'family-compromised-456';

    const records = [
      {
        id: 'rt-already-replaced',
        userId: 'usr-1',
        tokenHash,
        familyId,
        expiresAt: new Date(Date.now() + 1000000),
        revokedAt: new Date(Date.now() - 5000), // revoked in past
        replacedByTokenHash: 'hash-successor-123',
      },
      {
        id: 'rt-active-sibling',
        userId: 'usr-1',
        tokenHash: 'hash-successor-123',
        familyId,
        expiresAt: new Date(Date.now() + 1000000),
        revokedAt: null,
        replacedByTokenHash: null,
      },
    ];

    const mockPrisma = {
      refreshToken: {
        findUnique: vi.fn().mockResolvedValue(records[0]),
        updateMany: vi.fn().mockImplementation(async ({ where, data }) => {
          const matching = records.filter(
            (r) => r.familyId === where.familyId && (where.revokedAt === null ? r.revokedAt === null : true)
          );
          matching.forEach((r) => Object.assign(r, data));
          return { count: matching.length };
        }),
      },
      $transaction: vi.fn().mockImplementation(async (cb) => cb(mockPrisma)),
    } as unknown as PrismaClient;

    const result = await rotateRefreshToken(rawToken, mockPrisma);

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.reason).toBe('REUSE_DETECTED');

    // Sibling token in same family must be revoked
    expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { familyId, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('revokes entire token family upon user logout', async () => {
    const rawToken = generateRawRefreshToken();
    const tokenHash = hashRefreshToken(rawToken);
    const familyId = 'family-logout-789';

    const mockPrisma = {
      refreshToken: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'rt-1',
          familyId,
          tokenHash,
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
      $transaction: vi.fn().mockImplementation(async (cb) => cb(mockPrisma)),
    } as unknown as PrismaClient;

    const revoked = await revokeRefreshToken(rawToken, mockPrisma);
    expect(revoked).toBe(true);
    expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { familyId, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
