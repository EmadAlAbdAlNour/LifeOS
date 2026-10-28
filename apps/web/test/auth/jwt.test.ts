import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createAccessToken,
  verifyAccessToken,
  getJwtSecretKey,
  JWT_ISSUER,
  JWT_AUDIENCE,
  ACCESS_TOKEN_EXPIRES_IN_SECONDS,
} from '../../src/lib/auth/jwt';
import { SignJWT } from 'jose';

describe('JWT Access Token Lifecycle and Claim Verification', () => {
  const ORIGINAL_ENV = process.env;
  const TEST_SECRET = 'a-super-secret-key-that-is-at-least-32-characters-long!';

  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV, JWT_SECRET: TEST_SECRET };
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it('enforces minimum 32-character (256-bit) secret validation', () => {
    process.env.JWT_SECRET = 'short-secret';
    expect(() => getJwtSecretKey()).toThrow(/at least 32 characters/);

    delete process.env.JWT_SECRET;
    expect(() => getJwtSecretKey()).toThrow(/missing/);
  });

  it('issues signed JWT access token with correct claims and 15m expiration', async () => {
    const user = { id: 'usr-uuid-1234', email: 'test@example.com' };
    const { token, expiresIn } = await createAccessToken(user);

    expect(token).toBeDefined();
    expect(expiresIn).toBe(ACCESS_TOKEN_EXPIRES_IN_SECONDS);
    expect(expiresIn).toBe(900);

    const payload = await verifyAccessToken(token);
    expect(payload.sub).toBe(user.id);
    expect(payload.email).toBe(user.email);
    expect(payload.iss).toBe(JWT_ISSUER);
    expect(payload.aud).toBe(JWT_AUDIENCE);
    expect(payload.iat).toBeDefined();
    expect(payload.exp).toBeDefined();
    // Expiration is roughly 900s after issuance
    expect(payload.exp! - payload.iat!).toBe(900);
  });

  it('rejects access tokens signed with a different secret', async () => {
    const user = { id: 'usr-uuid-1234', email: 'test@example.com' };
    const { token } = await createAccessToken(user);

    // Change secret to another valid 32+ character key
    process.env.JWT_SECRET = 'different-secret-key-that-is-32-characters-long!';
    await expect(verifyAccessToken(token)).rejects.toThrow();
  });

  it('rejects tampered tokens', async () => {
    const user = { id: 'usr-uuid-1234', email: 'test@example.com' };
    const { token } = await createAccessToken(user);
    const tampered = token.slice(0, -6) + 'abcdef';

    await expect(verifyAccessToken(tampered)).rejects.toThrow();
  });

  it('rejects tokens with invalid or mismatched issuer/audience claims', async () => {
    const secretKey = new TextEncoder().encode(TEST_SECRET);
    const wrongIssuerToken = await new SignJWT({ email: 'test@example.com' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('usr-123')
      .setIssuer('wrong-issuer')
      .setAudience(JWT_AUDIENCE)
      .setExpirationTime('15m')
      .sign(secretKey);

    await expect(verifyAccessToken(wrongIssuerToken)).rejects.toThrow();

    const wrongAudienceToken = await new SignJWT({ email: 'test@example.com' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('usr-123')
      .setIssuer(JWT_ISSUER)
      .setAudience('wrong-aud')
      .setExpirationTime('15m')
      .sign(secretKey);

    await expect(verifyAccessToken(wrongAudienceToken)).rejects.toThrow();
  });

  it('rejects expired tokens', async () => {
    const secretKey = new TextEncoder().encode(TEST_SECRET);
    const expiredToken = await new SignJWT({ email: 'test@example.com' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('usr-123')
      .setIssuer(JWT_ISSUER)
      .setAudience(JWT_AUDIENCE)
      .setExpirationTime('-10s') // expired in past
      .sign(secretKey);

    await expect(verifyAccessToken(expiredToken)).rejects.toThrow();
  });
});
