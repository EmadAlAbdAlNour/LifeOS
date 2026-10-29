// Life OS — Multi-User Test Authentication & Request Helpers
// Standards: NFR-SEC-002, NFR-SEC-003

import { createAccessToken } from '../../src/lib/auth/jwt';

export const USER_A = {
  id: 'usr-aaa-1111-1111-111111111111',
  email: 'user.a@example.com',
  name: 'User A',
};

export const USER_B = {
  id: 'usr-bbb-2222-2222-222222222222',
  email: 'user.b@example.com',
  name: 'User B',
};

/**
 * Creates an authorized Request instance with Bearer token authentication.
 */
export async function createAuthenticatedRequest(
  url: string,
  user: { id: string; email: string } = USER_A,
  init: RequestInit = {}
): Promise<Request> {
  const { token } = await createAccessToken(user);
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && init.body && typeof init.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  return new Request(url, {
    ...init,
    headers,
  });
}
