// Life OS — User Timezone Day Resolution
// Standards: FR-HOME-001, FR-HABIT-003, NFR-L10N-001
//
// "Today" must be the user's local calendar day (their stored IANA timezone),
// never the server's UTC day. A Cairo user's day rolls over at 00:00 EET
// (22:00 UTC the previous day), not at 02:00 local as UTC boundaries produce.

export interface LocalDayInfo {
  /** Calendar date in the user's timezone, formatted YYYY-MM-DD. */
  readonly dateStr: string;
  /** Day of week for that local date: 0 = Sunday ... 6 = Saturday. */
  readonly dayOfWeek: number;
}

const FALLBACK_TIME_ZONE = 'UTC';

export function isValidTimeZone(timeZone: string | null | undefined): boolean {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function resolveTimeZone(timeZone: string | null | undefined): string {
  return isValidTimeZone(timeZone) ? (timeZone as string) : FALLBACK_TIME_ZONE;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getDateFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  formatterCache.set(timeZone, formatter);
  return formatter;
}

/** YYYY-MM-DD calendar date of `at` in `timeZone`. */
export function getLocalDateString(
  timeZone: string | null | undefined,
  at: Date = new Date()
): string {
  const resolved = resolveTimeZone(timeZone);
  const parts = getDateFormatter(resolved).formatToParts(at);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function getLocalDayInfo(
  timeZone: string | null | undefined,
  at: Date = new Date()
): LocalDayInfo {
  const dateStr = getLocalDateString(timeZone, at);
  const dayOfWeek = new Date(`${dateStr}T00:00:00.000Z`).getUTCDay();
  return { dateStr, dayOfWeek };
}

/**
 * UTC midnight of a calendar date. Task.dueDate is a Prisma @db.Date column,
 * which stores the date at UTC midnight, so date-only comparisons stay correct
 * as long as both sides are built from the same local calendar date string.
 */
export function localDateStartUtc(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}
