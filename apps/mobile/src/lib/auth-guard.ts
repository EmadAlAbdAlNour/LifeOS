// Life OS Mobile — authentication guard decision helpers
// Standards: NFR-SEC-002, CLN-04

import { LifeOsApiError } from '@lifeos/api-client';

/**
 * Stored credentials are cleared only on a definitive 401 Unauthorized
 * (expired or revoked refresh token).
 *
 * Generic 403 (CSRF/WAF), 429 rate limits, 5xx server errors and network drops
 * must preserve stored credentials so a flaky connection never signs the user out.
 */
export function shouldClearAuthTokens(err: unknown): boolean {
  return err instanceof LifeOsApiError && err.status === 401;
}
