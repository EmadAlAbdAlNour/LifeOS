'use client';

import { LifeOsApiClient } from '@lifeos/api-client';
import { deviceTimeZoneHeaders } from '../device-timezone';

// An expired session must not look like a slow page. When the API answers 401
// and the cookie refresh cannot recover it, the client calls this and the user
// lands on the sign-in screen with the screen they were on remembered. The
// auth routes themselves are excluded inside the client, so a rejected sign-in
// stays a form error rather than a redirect loop.
async function redirectToLogin(): Promise<void> {
  if (typeof window === 'undefined') return;

  const { pathname, search } = window.location;
  if (pathname.startsWith('/login') || pathname.startsWith('/register')) return;

  const from = `${pathname}${search}`;

  // The session cookie outlives the token: while it is still on the browser the
  // middleware sees a signed-in user and answers a request for /login with the
  // dashboard, which bounces the redirect straight back. Clearing it first is
  // what makes the sign-in screen reachable. A plain fetch, not the client, so
  // a 401 here cannot re-enter this function.
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
  } catch {
    // Redirect anyway: a cookie that will not clear must not trap the user.
  }

  window.location.replace(`/login?from=${encodeURIComponent(from)}`);
}

// Client-side singleton configured with cookie credentials for web App Router.
// Every request is bounded: one that never settles leaves the screen on its
// loading state with no way forward, which is indistinguishable from a hang.
export const apiClient = new LifeOsApiClient({
  baseUrl: '',
  credentials: 'include',
  timeoutMs: 15000,
  // The day the API works out ("today", due dates, the receipt's countdown) is
  // the day this browser is in, so every call carries the browser's zone.
  dynamicHeaders: deviceTimeZoneHeaders,
  tokenProvider: {
    // The web client authenticates with httpOnly cookies, so there is no token
    // to hand out; the provider exists for the failure callback.
    getAccessToken: () => null,
    onAuthenticationFailed: redirectToLogin,
  },
});

export { LifeOsApiClient };
