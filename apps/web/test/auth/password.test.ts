import { describe, it, expect } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  assertPasswordByteLimit,
  BCRYPT_WORK_FACTOR,
  BCRYPT_MAX_BYTES,
} from '../../src/lib/auth/password';

describe('Password Security and Hashing', () => {
  it('enforces bcrypt work factor >= 12', () => {
    expect(BCRYPT_WORK_FACTOR).toBeGreaterThanOrEqual(12);
  });

  it('hashes and verifies a valid password correctly', async () => {
    const rawPassword = 'ValidStrongPassword123!@#';
    const hash = await hashPassword(rawPassword);

    expect(hash).toBeDefined();
    expect(hash).not.toBe(rawPassword);
    // bcrypt hashes start with $2a$, $2b$, or $2y$ and cost indicator 12
    expect(hash).toMatch(/^\$2[aby]\$12\$/);

    const isValid = await verifyPassword(rawPassword, hash);
    expect(isValid).toBe(true);

    const isWrongValid = await verifyPassword('WrongPassword123!', hash);
    expect(isWrongValid).toBe(false);
  });

  it('rejects passwords exceeding bcrypt 72 UTF-8 bytes rather than silently truncating', async () => {
    // 73 ASCII bytes
    const longAsciiPassword = 'A'.repeat(73);
    expect(() => assertPasswordByteLimit(longAsciiPassword)).toThrow(/exceeds bcrypt maximum limit/);
    await expect(hashPassword(longAsciiPassword)).rejects.toThrow(/exceeds bcrypt maximum limit/);

    // Multi-byte Arabic characters: 'كلمةالسرالمشفرة' is 32 bytes (15 chars)
    // 3 repetitions = 96 bytes > 72 bytes
    const longMultiBytePassword = 'كلمةالسرالمشفرة'.repeat(3);
    const byteLength = new TextEncoder().encode(longMultiBytePassword).length;
    expect(byteLength).toBeGreaterThan(BCRYPT_MAX_BYTES);
    expect(() => assertPasswordByteLimit(longMultiBytePassword)).toThrow(/exceeds bcrypt maximum limit/);
    await expect(hashPassword(longMultiBytePassword)).rejects.toThrow(/exceeds bcrypt maximum limit/);
  });

  it('safely verifies passwords at exact boundary limits (72 bytes)', async () => {
    const exact72Bytes = 'B'.repeat(72);
    expect(new TextEncoder().encode(exact72Bytes).length).toBe(72);

    const hash = await hashPassword(exact72Bytes);
    const valid = await verifyPassword(exact72Bytes, hash);
    expect(valid).toBe(true);
  });
});
