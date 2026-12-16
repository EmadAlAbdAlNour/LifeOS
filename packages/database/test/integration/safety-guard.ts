// Life OS — Disposable Database Safety Guard
// Standard: AGENTS.md §2.2, TASK-VERIFY-02

/**
 * Validates that the provided DATABASE_URL points strictly to an authorized local disposable test instance.
 * Fails closed if the database host or name appears remote, Neon-hosted, or production.
 */
export function assertSafeDisposableDatabaseUrl(urlStr: string | undefined): string {
  if (!urlStr) {
    throw new Error('[SAFETY GUARD] DATABASE_URL is not set. Aborting integration tests.');
  }

  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch (err: any) {
    throw new Error(`[SAFETY GUARD] Invalid DATABASE_URL format: ${urlStr} (${err.message})`);
  }

  const hostname = parsed.hostname.toLowerCase();
  const allowedHosts = new Set(['localhost', '127.0.0.1', '::1']);

  if (!allowedHosts.has(hostname)) {
    throw new Error(
      `[SAFETY GUARD VIOLATION] Target host "${hostname}" is NOT an authorized local disposable test database. Only localhost, 127.0.0.1, or ::1 are permitted.`
    );
  }

  // Reject any Neon or external service strings even if hostname tricks were attempted
  if (
    hostname.includes('neon') ||
    urlStr.includes('neon.tech') ||
    urlStr.includes('-pooler') ||
    urlStr.includes('aws')
  ) {
    throw new Error(
      `[SAFETY GUARD VIOLATION] Remote managed or Neon databases are strictly prohibited for destructive integration tests.`
    );
  }

  // Database name must indicate test/disposable
  const dbName = parsed.pathname.replace(/^\//, '').toLowerCase();
  if (!dbName.includes('test') && !dbName.includes('disposable')) {
    throw new Error(
      `[SAFETY GUARD VIOLATION] Database name "${dbName}" does not contain "test" or "disposable". Destructive operations aborted.`
    );
  }

  return urlStr;
}
