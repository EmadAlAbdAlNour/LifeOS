// Life OS Web — the browser's own timezone
// Standards: FR-HOME-001, NFR-L10N-001
//
// "Today" belongs to the device, so the browser says which zone it is in and the
// server does its day arithmetic there. The zone is read when a request is made,
// never at import: this module also runs during server rendering, and a zone
// read then would be the server's.

export const CLIENT_TIME_ZONE_HEADER = 'X-Client-Timezone';

/** The browser's IANA zone, or nothing when there is no browser to ask. */
export function browserTimeZone(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof zone === 'string' && zone.length > 0 ? zone : undefined;
  } catch {
    return undefined;
  }
}

/** Headers that carry the device's zone on every API call. */
export function deviceTimeZoneHeaders(): Record<string, string> | undefined {
  const zone = browserTimeZone();
  return zone ? { [CLIENT_TIME_ZONE_HEADER]: zone } : undefined;
}
