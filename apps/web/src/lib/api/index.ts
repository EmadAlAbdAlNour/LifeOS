'use client';

import { LifeOsApiClient } from '@lifeos/api-client';

// An expired session must not look like a slow page. When the API answers 401
// and the cookie refresh cannot recover it, the client calls this and the user
// lands on the sign-in screen with the screen they were on remembered. The
// auth routes themselves are excluded inside the client, so a rejected sign-in
// stays a form error rather than a redirect loop.
function redirectToLogin(): void {
  if (typeof window === 'undefined') return;

  const { pathname, search } = window.location;
  if (pathname.startsWith('/login') || pathname.startsWith('/register')) return;

  const from = `${pathname}${search}`;
  window.location.replace(`/login?from=${encodeURIComponent(from)}`);
}

// Client-side singleton configured with cookie credentials for web App Router.
// Every request is bounded: one that never settles leaves the screen on its
// loading state with no way forward, which is indistinguishable from a hang.
export const apiClient = new LifeOsApiClient({
  baseUrl: '',
  credentials: 'include',
  timeoutMs: 15000,
  tokenProvider: {
    // The web client authenticates with httpOnly cookies, so there is no token
    // to hand out; the provider exists for the failure callback.
    getAccessToken: () => null,
    onAuthenticationFailed: redirectToLogin,
  },
});

export { LifeOsApiClient };
