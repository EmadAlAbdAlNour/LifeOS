// Life OS — route classification
//
// One list, imported by the proxy (which redirects a signed-in visitor away
// from the sign-in screens) and by the auth context (which must not ask the
// server who it is on a screen shown to visitors who have no session yet).
// A new public page belongs here, not in a second path check somewhere else.

/** Screens a visitor sees before signing in. */
export const AUTH_ROUTES = ['/login', '/register'] as const;

export function isAuthRoute(pathname: string): boolean {
  return (AUTH_ROUTES as readonly string[]).includes(pathname);
}
