// Life OS Mobile — the phone's own timezone
// Standards: FR-HOME-001, NFR-L10N-001, AGENTS.md §2.7
//
// "Today" belongs to the phone, so the phone says which zone it is in and the
// server does its day arithmetic there. Nothing is stored, so the app cannot
// drift from the device it runs on.
//
// Hermes on Android ships Intl.DateTimeFormat but not Intl.PluralRules, and an
// Intl object built at module scope once killed the process before React could
// draw. The construction here is inside a function, and it is called when a
// request is made.

export const CLIENT_TIME_ZONE_HEADER = 'X-Client-Timezone';

/**
 * A zone name for a device whose runtime reports none: the current UTC offset as
 * a fixed-offset IANA zone. "Today" is still the device's day, which is what the
 * server needs. Only whole-hour offsets have a fixed-offset name.
 */
function offsetTimeZone(now: Date = new Date()): string | undefined {
  const minutes = -now.getTimezoneOffset();
  if (!Number.isFinite(minutes) || minutes % 60 !== 0) return undefined;
  if (minutes === 0) return 'UTC';
  // Etc/GMT signs are inverted: Etc/GMT-2 is two hours ahead of UTC.
  const hours = minutes / 60;
  return `Etc/GMT${hours > 0 ? '-' : '+'}${Math.abs(hours)}`;
}

/** The device's IANA zone, or its current offset when the runtime names none. */
export function deviceTimeZone(): string | undefined {
  try {
    const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (typeof zone === 'string' && zone.length > 0) return zone;
  } catch {
    // Fall through to the offset.
  }
  try {
    return offsetTimeZone();
  } catch {
    return undefined;
  }
}

/** Headers that carry the device's zone on every API call. */
export function deviceTimeZoneHeaders(): Record<string, string> | undefined {
  const zone = deviceTimeZone();
  return zone ? { [CLIENT_TIME_ZONE_HEADER]: zone } : undefined;
}
