// Life OS — Refresh Token Lifecycle, Rotation, and Family Revocation
// Standards: NFR-SEC-002, AGENTS.md §2.3

import crypto from 'node:crypto';
import { db, type PrismaClient } from '@lifeos/database';

export const REFRESH_TOKEN_EXPIRATION_DAYS = 30;

export interface TokenFamilySession {
  readonly rawRefreshToken: string;
  readonly tokenHash: string;
  readonly familyId: string;
  readonly expiresAt: Date;
}

export type RotateTokenResult =
  | { success: true; userId: string; newRawRefreshToken: string; familyId: string }
  | { success: false; reason: 'NOT_FOUND' | 'EXPIRED' | 'REUSE_DETECTED' };

/**
 * Generates a cryptographically secure, high-entropy 256-bit random string.
 */
export function generateRawRefreshToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

/**
 * Computes the SHA-256 hash of a raw refresh token for safe database persistence.
 */
export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Calculates the expiration timestamp for a refresh token (30 days from now).
 */
export function calculateRefreshTokenExpiry(): Date {
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + REFRESH_TOKEN_EXPIRATION_DAYS);
  return expiry;
}

/**
 * Creates a brand new refresh token session with a new familyId.
 * Used on registration and fresh login.
 */
export async function createRefreshTokenSession(
  userId: string,
  prismaClient: PrismaClient = db
): Promise<TokenFamilySession> {
  const rawRefreshToken = generateRawRefreshToken();
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const familyId = crypto.randomUUID();
  const expiresAt = calculateRefreshTokenExpiry();

  await prismaClient.refreshToken.create({
    data: {
      userId,
      tokenHash,
      familyId,
      expiresAt,
    },
  });

  return {
    rawRefreshToken,
    tokenHash,
    familyId,
    expiresAt,
  };
}

/**
 * Rotates a refresh token with strict concurrency protection, atomic conditional replacement,
 * and token-family reuse detection.
 *
 * Concurrency & Race-Condition Guardrails:
 * - The entire operation (lookup, validation, conditional replacement, successor creation)
 *   runs inside a database transaction.
 * - The database update is conditional: it requires id = existing.id, revokedAt = null,
 *   replacedByTokenHash = null, and expiresAt > now.
 * - If two concurrent requests contend for the same token, the database operation decides the winner:
 *   only one transaction's conditional update can affect a row (count = 1).
 * - A losing transaction sees count = 0, creates ZERO successor tokens, re-evaluates the token state,
 *   and revokes the entire token family upon detecting reuse.
 */
export async function rotateRefreshToken(
  rawToken: string,
  prismaClient: PrismaClient = db
): Promise<RotateTokenResult> {
  const tokenHash = hashRefreshToken(rawToken);

  return prismaClient.$transaction(async (tx) => {
    // 1. Initial lookup within transaction
    const existingToken = await tx.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (!existingToken) {
      return { success: false, reason: 'NOT_FOUND' };
    }

    const now = new Date();

    // 2. Reuse detection for already-revoked or already-replaced tokens:
    // Presenting an inactive token breaches security; revoke all active tokens in the family.
    if (existingToken.revokedAt !== null || existingToken.replacedByTokenHash !== null) {
      await tx.refreshToken.updateMany({
        where: { familyId: existingToken.familyId, revokedAt: null },
        data: { revokedAt: now },
      });
      return { success: false, reason: 'REUSE_DETECTED' };
    }

    // 3. Expiration check: an expired token must return EXPIRED, never falsely reported as reuse attack.
    if (existingToken.expiresAt <= now) {
      return { success: false, reason: 'EXPIRED' };
    }

    // 4. Generate successor token details within the same family
    const newRawRefreshToken = generateRawRefreshToken();
    const newTokenHash = hashRefreshToken(newRawRefreshToken);
    const newExpiresAt = calculateRefreshTokenExpiry();

    // 5. Conditional atomic update: ensures the token has not been revoked or replaced
    // concurrently by another request. The database update decides the winner.
    const updateResult = await tx.refreshToken.updateMany({
      where: {
        id: existingToken.id,
        revokedAt: null,
        replacedByTokenHash: null,
        expiresAt: { gt: now },
      },
      data: {
        revokedAt: now,
        replacedByTokenHash: newTokenHash,
      },
    });

    // 6. Check affected-row count: if 0, another concurrent transaction won the rotation race.
    // Under NO circumstances may this losing attempt create a successor token.
    if (updateResult.count === 0) {
      const reloadedToken = await tx.refreshToken.findUnique({
        where: { id: existingToken.id },
      });

      if (!reloadedToken) {
        return { success: false, reason: 'NOT_FOUND' };
      }

      // Check whether it expired concurrently vs was rotated/revoked
      if (reloadedToken.expiresAt <= now) {
        return { success: false, reason: 'EXPIRED' };
      }

      // Token was rotated or revoked by another request: trigger token family revocation
      await tx.refreshToken.updateMany({
        where: { familyId: existingToken.familyId, revokedAt: null },
        data: { revokedAt: now },
      });

      return { success: false, reason: 'REUSE_DETECTED' };
    }

    // 7. Successor creation: only the winning request creates a successor token
    await tx.refreshToken.create({
      data: {
        userId: existingToken.userId,
        tokenHash: newTokenHash,
        familyId: existingToken.familyId,
        expiresAt: newExpiresAt,
      },
    });

    return {
      success: true,
      userId: existingToken.userId,
      newRawRefreshToken,
      familyId: existingToken.familyId,
    };
  });
}

/**
 * Revokes an individual refresh token and all tokens in its family upon logout.
 */
export async function revokeRefreshToken(
  rawToken: string,
  prismaClient: PrismaClient = db
): Promise<boolean> {
  const tokenHash = hashRefreshToken(rawToken);

  return prismaClient.$transaction(async (tx) => {
    const existing = await tx.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (!existing) {
      return false;
    }

    await tx.refreshToken.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return true;
  });
}

/**
 * Cleans up expired and revoked refresh tokens older than 7 days.
 * Deterministic, zero-recurring-cost hygiene without external cron service.
 */
export async function cleanupStaleTokens(prismaClient: PrismaClient = db): Promise<number> {
  const threshold = new Date();
  threshold.setDate(threshold.getDate() - 7);

  const result = await prismaClient.refreshToken.deleteMany({
    where: {
      OR: [
        { expiresAt: { lt: threshold } },
        { revokedAt: { not: null, lt: threshold } },
      ],
    },
  });

  return result.count;
}
