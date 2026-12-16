// Life OS — Persistent PostgreSQL Rate Limiting with Keyed HMAC
// Standards: NFR-SEC-005, AGENTS.md §2.1

import crypto from 'node:crypto';
import { db, type PrismaClient } from '@lifeos/database';

export interface RateLimitOptions {
  readonly maxAttempts?: number;
  readonly windowSeconds?: number;
}

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly points: number;
  readonly remaining: number;
  readonly resetAt: Date;
}

/**
 * Validates and retrieves the dedicated rate-limit hashing secret.
 * Throws if the secret is missing or shorter than 32 characters (256 bits).
 * This secret must remain stable across all application instances sharing the database.
 */
export function getRateLimitHashSecret(): string {
  const secret = process.env.RATE_LIMIT_HASH_SECRET;
  if (!secret) {
    throw new Error('RATE_LIMIT_HASH_SECRET environment variable is missing');
  }
  if (secret.length < 32) {
    throw new Error('RATE_LIMIT_HASH_SECRET must be at least 32 characters (256 bits) in length');
  }
  return secret;
}

/**
 * Computes a keyed HMAC-SHA-256 digest for rate limit identifiers (IP address, email, etc.)
 * using RATE_LIMIT_HASH_SECRET to prevent rainbow table or dictionary pre-computation attacks
 * against hashed values stored in the database.
 */
export function hashRateLimitKey(
  prefix: string,
  identifier: string
): string {
  const secret = getRateLimitHashSecret();
  const normalized = identifier.trim().toLowerCase();
  return crypto.createHmac('sha256', secret).update(`${prefix}:${normalized}`).digest('hex');
}

/**
 * Checks and increments the rate limit counter for a given identifier using atomic PostgreSQL transactions.
 * Zero external services, zero paid APIs.
 */
export async function checkRateLimit(
  prefix: string,
  identifier: string,
  options: RateLimitOptions = {},
  prismaClient: PrismaClient = db
): Promise<RateLimitResult> {
  const maxAttempts = options.maxAttempts ?? 5;
  const windowSeconds = options.windowSeconds ?? 900; // 15 minutes default
  const keyHash = hashRateLimitKey(prefix, identifier);
  const now = new Date();

  return prismaClient.$transaction(async (tx) => {
    const existing = await tx.rateLimit.findUnique({
      where: { keyHash },
    });

    if (!existing || existing.expiresAt <= now) {
      // Create fresh window or reset expired window
      const newExpiresAt = new Date(now.getTime() + windowSeconds * 1000);

      await tx.rateLimit.upsert({
        where: { keyHash },
        create: {
          keyHash,
          points: 1,
          expiresAt: newExpiresAt,
        },
        update: {
          points: 1,
          expiresAt: newExpiresAt,
        },
      });

      return {
        allowed: true,
        points: 1,
        remaining: maxAttempts - 1,
        resetAt: newExpiresAt,
      };
    }

    // Existing active window
    if (existing.points >= maxAttempts) {
      return {
        allowed: false,
        points: existing.points,
        remaining: 0,
        resetAt: existing.expiresAt,
      };
    }

    const updated = await tx.rateLimit.update({
      where: { id: existing.id },
      data: {
        points: { increment: 1 },
      },
    });

    return {
      allowed: true,
      points: updated.points,
      remaining: Math.max(0, maxAttempts - updated.points),
      resetAt: existing.expiresAt,
    };
  });
}

/**
 * Extracts client IP identifier from request headers safely.
 */
export function getClientIp(request: Request): string {
  const xForwardedFor = request.headers.get('x-forwarded-for');
  if (xForwardedFor) {
    const firstIp = xForwardedFor.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();

  return '127.0.0.1';
}

/**
 * Cleans up expired rate limit records.
 */
export async function cleanupExpiredRateLimits(prismaClient: PrismaClient = db): Promise<number> {
  const result = await prismaClient.rateLimit.deleteMany({
    where: {
      expiresAt: { lt: new Date() },
    },
  });
  return result.count;
}
