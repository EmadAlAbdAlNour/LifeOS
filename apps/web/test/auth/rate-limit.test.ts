import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  hashRateLimitKey,
  getRateLimitHashSecret,
  getClientIp,
  checkRateLimit,
  cleanupExpiredRateLimits,
} from '../../src/lib/auth/rate-limit';
import type { PrismaClient } from '@lifeos/database';

describe('Persistent PostgreSQL Rate Limiting with Keyed HMAC', () => {
  const ORIGINAL_ENV = process.env;
  const DEFAULT_TEST_SECRET = 'test-rate-limit-hash-secret-minimum-32-chars-long!';

  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      RATE_LIMIT_HASH_SECRET: DEFAULT_TEST_SECRET,
    };
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  describe('HMAC-SHA-256 Key Hashing', () => {
    it('produces identical digest for identical normalized identifiers and the same secret', () => {
      const hash1 = hashRateLimitKey('login_email', 'User@Example.COM');
      const hash2 = hashRateLimitKey('login_email', '  user@example.com  ');
      expect(hash1).toBe(hash2);
      expect(hash1).toMatch(/^[0-9a-f]{64}$/);
      expect(hash1).not.toContain('user@example.com');
      expect(hash1).not.toContain('User');
    });

    it('produces different digests for different identifiers with the same secret', () => {
      const hashA = hashRateLimitKey('login_email', 'alice@example.com');
      const hashB = hashRateLimitKey('login_email', 'bob@example.com');
      expect(hashA).not.toBe(hashB);
    });

    it('produces different digests for different prefixes with the same identifier', () => {
      const hashIp = hashRateLimitKey('login_ip', '192.168.1.1');
      const hashEmail = hashRateLimitKey('login_email', '192.168.1.1');
      expect(hashIp).not.toBe(hashEmail);
    });

    it('produces different digests when the secret changes for the same identifier', () => {
      const secret1 = 'secret-number-one-must-be-at-least-32-chars!';
      const secret2 = 'secret-number-two-must-be-at-least-32-chars!';

      process.env.RATE_LIMIT_HASH_SECRET = secret1;
      const hash1 = hashRateLimitKey('login_ip', '10.0.0.1');

      process.env.RATE_LIMIT_HASH_SECRET = secret2;
      const hash2 = hashRateLimitKey('login_ip', '10.0.0.1');

      expect(hash1).not.toBe(hash2);
    });

    it('fails safely and explicitly when RATE_LIMIT_HASH_SECRET is missing', () => {
      delete process.env.RATE_LIMIT_HASH_SECRET;

      expect(() => getRateLimitHashSecret()).toThrowError(
        'RATE_LIMIT_HASH_SECRET environment variable is missing'
      );
      expect(() => hashRateLimitKey('login_ip', '127.0.0.1')).toThrowError(
        'RATE_LIMIT_HASH_SECRET environment variable is missing'
      );
    });

    it('fails safely and explicitly when RATE_LIMIT_HASH_SECRET is shorter than 32 characters', () => {
      process.env.RATE_LIMIT_HASH_SECRET = 'too-short-secret';

      expect(() => getRateLimitHashSecret()).toThrowError(
        'RATE_LIMIT_HASH_SECRET must be at least 32 characters (256 bits) in length'
      );
      expect(() => hashRateLimitKey('login_ip', '127.0.0.1')).toThrowError(
        'RATE_LIMIT_HASH_SECRET must be at least 32 characters (256 bits) in length'
      );
    });
  });

  describe('Client IP Extraction', () => {
    it('safely extracts client IP from headers', () => {
      const reqWithForwarded = new Request('https://lifeos.internal/api/auth/login', {
        headers: { 'x-forwarded-for': '203.0.113.195, 70.41.3.18, 150.172.238.178' },
      });
      expect(getClientIp(reqWithForwarded)).toBe('203.0.113.195');

      const reqWithRealIp = new Request('https://lifeos.internal/api/auth/login', {
        headers: { 'x-real-ip': '198.51.100.42' },
      });
      expect(getClientIp(reqWithRealIp)).toBe('198.51.100.42');

      const plainReq = new Request('https://lifeos.internal/api/auth/login');
      expect(getClientIp(plainReq)).toBe('127.0.0.1');
    });
  });

  describe('Rate Limiter Atomic Counter', () => {
    it('allows requests within threshold and blocks upon exceeding limit', async () => {
      let storedRateLimit: any = null;

      const mockTx = {
        rateLimit: {
          findUnique: vi.fn().mockImplementation(async () => storedRateLimit),
          upsert: vi.fn().mockImplementation(async ({ create }) => {
            storedRateLimit = { id: 'rl-1', ...create, points: 1 };
            return storedRateLimit;
          }),
          update: vi.fn().mockImplementation(async ({ data }) => {
            storedRateLimit = {
              ...storedRateLimit,
              points: storedRateLimit.points + data.points.increment,
            };
            return storedRateLimit;
          }),
        },
      };

      const mockPrisma = {
        $transaction: vi.fn().mockImplementation(async (cb) => cb(mockTx)),
      } as unknown as PrismaClient;

      // Attempt 1: First attempt initializes window
      const res1 = await checkRateLimit('login', '192.168.1.1', { maxAttempts: 3, windowSeconds: 60 }, mockPrisma);
      expect(res1.allowed).toBe(true);
      expect(res1.points).toBe(1);
      expect(res1.remaining).toBe(2);

      // Attempt 2: Second attempt increments
      const res2 = await checkRateLimit('login', '192.168.1.1', { maxAttempts: 3, windowSeconds: 60 }, mockPrisma);
      expect(res2.allowed).toBe(true);
      expect(res2.points).toBe(2);
      expect(res2.remaining).toBe(1);

      // Attempt 3: Third attempt reaches threshold
      const res3 = await checkRateLimit('login', '192.168.1.1', { maxAttempts: 3, windowSeconds: 60 }, mockPrisma);
      expect(res3.allowed).toBe(true);
      expect(res3.points).toBe(3);
      expect(res3.remaining).toBe(0);

      // Attempt 4: Fourth attempt blocked!
      const res4 = await checkRateLimit('login', '192.168.1.1', { maxAttempts: 3, windowSeconds: 60 }, mockPrisma);
      expect(res4.allowed).toBe(false);
      expect(res4.remaining).toBe(0);
    });

    it('cleans up expired rate limit records', async () => {
      const mockPrisma = {
        rateLimit: {
          deleteMany: vi.fn().mockResolvedValue({ count: 5 }),
        },
      } as unknown as PrismaClient;

      const cleaned = await cleanupExpiredRateLimits(mockPrisma);
      expect(cleaned).toBe(5);
      expect(mockPrisma.rateLimit.deleteMany).toHaveBeenCalledWith({
        where: {
          expiresAt: { lt: expect.any(Date) },
        },
      });
    });
  });
});
