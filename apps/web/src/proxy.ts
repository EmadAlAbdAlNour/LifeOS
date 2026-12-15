import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from './lib/auth/cookies';

const PROTECTED_PREFIXES = [
  '/review',
  '/tasks',
  '/projects',
  '/goals',
  '/habits',
  '/finances',
  '/notes',
  '/settings',
];

const AUTH_ROUTES = ['/login', '/register'];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const hasAuthToken =
    request.cookies.has(ACCESS_COOKIE_NAME) ||
    request.cookies.has(REFRESH_COOKIE_NAME);

  const isAuthRoute = AUTH_ROUTES.some((route) => pathname === route);

  // If user is already authenticated and visits /login or /register, redirect to dashboard
  if (hasAuthToken && isAuthRoute) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // If user is unauthenticated and visits protected page
  const isProtected =
    pathname === '/' ||
    PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (!hasAuthToken && isProtected) {
    const loginUrl = new URL('/login', request.url);
    if (pathname !== '/') {
      loginUrl.searchParams.set('from', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export default proxy;

export const config = {
  matcher: [
    '/',
    '/review',
    '/tasks/:path*',
    '/projects/:path*',
    '/goals/:path*',
    '/habits/:path*',
    '/finances/:path*',
    '/notes/:path*',
    '/settings/:path*',
    '/login',
    '/register',
  ],
};
