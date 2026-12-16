// Life OS — Password Hashing and Verification
// Standards: NFR-SEC-001, AGENTS.md §2.3

import bcrypt from 'bcrypt';

/**
 * Minimum bcrypt cost factor approved for Life OS.
 */
export const BCRYPT_WORK_FACTOR = 12;

/**
 * Maximum password byte limit imposed by bcrypt's native algorithm.
 * Inputs exceeding 72 UTF-8 bytes must be rejected rather than silently truncated.
 */
export const BCRYPT_MAX_BYTES = 72;

/**
 * Asserts that a password string does not exceed bcrypt's 72-byte UTF-8 limit.
 * @throws {Error} if length in bytes > 72
 */
export function assertPasswordByteLimit(password: string): void {
  const byteLength = new TextEncoder().encode(password).length;
  if (byteLength > BCRYPT_MAX_BYTES) {
    throw new Error(
      `Password exceeds bcrypt maximum limit of ${BCRYPT_MAX_BYTES} UTF-8 bytes (${byteLength} bytes provided)`
    );
  }
}

/**
 * Hashes a plaintext password using bcrypt with work factor >= 12.
 */
export async function hashPassword(password: string): Promise<string> {
  assertPasswordByteLimit(password);
  return bcrypt.hash(password, BCRYPT_WORK_FACTOR);
}

/**
 * Compares a candidate password against an existing bcrypt hash.
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const byteLength = new TextEncoder().encode(password).length;
  if (byteLength > BCRYPT_MAX_BYTES) {
    return false;
  }
  return bcrypt.compare(password, hash);
}
