// Life OS — JWT Access Token Issuance and Verification
// Standards: NFR-SEC-002, AGENTS.md §2.3

import { SignJWT, jwtVerify, type JWTPayload } from 'jose';

export const JWT_ISSUER = 'lifeos-api';
export const JWT_AUDIENCE = 'lifeos-app';
export const ACCESS_TOKEN_EXPIRES_IN_SECONDS = 900; // 15 minutes

export interface AccessTokenPayload extends JWTPayload {
  sub: string; // User UUID
  email: string;
}

/**
 * Validates and retrieves the JWT secret key.
 * Throws if the secret is missing or shorter than 32 characters (256 bits).
 */
export function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is missing');
  }
  if (secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters (256 bits) in length');
  }
  return new TextEncoder().encode(secret);
}

/**
 * Issues a cryptographically signed access JWT valid for 15 minutes.
 */
export async function createAccessToken(user: { id: string; email: string }): Promise<{
  token: string;
  expiresIn: number;
}> {
  const secretKey = getJwtSecretKey();

  const token = await new SignJWT({ email: user.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_EXPIRES_IN_SECONDS}s`)
    .sign(secretKey);

  return {
    token,
    expiresIn: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
  };
}

/**
 * Strictly verifies an access token's signature, issuer, audience, subject, and expiration.
 * Returns the verified payload or throws on validation failure.
 */
export async function verifyAccessToken(token: string): Promise<AccessTokenPayload> {
  const secretKey = getJwtSecretKey();

  const { payload } = await jwtVerify(token, secretKey, {
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });

  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Invalid token subject claim');
  }

  if (!payload.email || typeof payload.email !== 'string') {
    throw new Error('Invalid token email claim');
  }

  return payload as AccessTokenPayload;
}
