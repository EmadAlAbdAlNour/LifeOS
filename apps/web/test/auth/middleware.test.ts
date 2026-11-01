// Life OS — Next.js Route Guard Proxy Unit Test (Next.js 16)
// Standards: NFR-SEC-002, CLN-03

import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '../../src/proxy';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../../src/lib/auth/cookies';

describe('Next.js Route Guard Proxy (Next.js 16)', () => {
  it('redirects unauthenticated requests without cookies to /login', () => {
    const req = new NextRequest('https://lifeos.internal/tasks');
    const res = proxy(req);

    expect(res.status).toBe(307);
    const location = res.headers.get('location');
    expect(location).toContain('/login');
    expect(location).toContain('from=%2Ftasks');
  });

  it('redirects unauthenticated request to / without adding from param', () => {
    const req = new NextRequest('https://lifeos.internal/');
    const res = proxy(req);

    expect(res.status).toBe(307);
    const location = res.headers.get('location');
    expect(location).toBe('https://lifeos.internal/login');
  });

  it('allows requests through when access token cookie is present', () => {
    const req = new NextRequest('https://lifeos.internal/tasks', {
      headers: {
        cookie: `${ACCESS_COOKIE_NAME}=valid-access-token`,
      },
    });
    const res = proxy(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('allows requests through when refresh token cookie is present (session restoration)', () => {
    const req = new NextRequest('https://lifeos.internal/habits', {
      headers: {
        cookie: `${REFRESH_COOKIE_NAME}=valid-refresh-token`,
      },
    });
    const res = proxy(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('redirects authenticated user away from /login to dashboard', () => {
    const req = new NextRequest('https://lifeos.internal/login', {
      headers: {
        cookie: `${ACCESS_COOKIE_NAME}=valid-access-token`,
      },
    });
    const res = proxy(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://lifeos.internal/');
  });
});
