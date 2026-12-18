// Life OS — User Timezone Day Resolution
// Standards: FR-HOME-001, FR-HABIT-003, NFR-L10N-001
//
// "Today" must be the day the user is living in, never the server's UTC day. A
// Cairo user's day rolls over at 00:00 EET (22:00 UTC the previous day), not at
// 02:00 local as UTC boundaries produce.
//
// The zone comes from the device that made the request: every client sends its
// own zone in the X-Client-Timezone header. Nothing is stored, so the app cannot
// drift from the phone it runs on.

export interface LocalDayInfo {
  /** Calendar date in the user's timezone, formatted YYYY-MM-DD. */
  readonly dateStr: string;
  /** Day of week for that local date: 0 = Sunday ... 6 = Saturday. */
  readonly dayOfWeek: number;
}

export const FALLBACK_TIME_ZONE = 'UTC';

/** Header the clients use to name the device's own IANA zone. */
export const CLIENT_TIME_ZONE_HEADER = 'x-client-timezone';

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

/**
 * The zone of the device behind this request. A request that names no zone, or
 * names one the runtime does not know, is read as UTC.
 */
export function resolveRequestTimeZone(request: Request): string {
  return resolveTimeZone(request.headers.get(CLIENT_TIME_ZONE_HEADER));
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

/** Minutes that `timeZone` is ahead of UTC at the instant `at`. */
function zoneOffsetMinutes(timeZone: string, at: Date): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = formatter.formatToParts(at);
  const value = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? '0');
  // Intl renders midnight as hour 24 in some ICU builds.
  const hour = value('hour') % 24;
  const asUtc = Date.UTC(value('year'), value('month') - 1, value('day'), hour, value('minute'), value('second'));
  return (asUtc - at.getTime()) / 60000;
}

/**
 * The UTC instant of a wall-clock time in `timeZone`.
 * Two passes so a daylight-saving boundary does not shift the result by an hour.
 */
export function zonedDateTimeToUtc(dateStr: string, timeStr: string, timeZone: string): Date {
  const resolved = resolveTimeZone(timeZone);
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  const naive = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  const firstOffset = zoneOffsetMinutes(resolved, new Date(naive));
  let instant = naive - firstOffset * 60000;
  const secondOffset = zoneOffsetMinutes(resolved, new Date(instant));
  if (secondOffset !== firstOffset) {
    instant = naive - secondOffset * 60000;
  }
  return new Date(instant);
}

/** The UTC instant the local day `dateStr` begins. */
export function localDayStartUtc(dateStr: string, timeZone: string): Date {
  return zonedDateTimeToUtc(dateStr, '00:00', timeZone);
}

/** The UTC instant the local day `dateStr` ends (the next local midnight). */
export function localDayEndUtc(dateStr: string, timeZone: string): Date {
  return zonedDateTimeToUtc(addCalendarDays(dateStr, 1), '00:00', timeZone);
}

/** "HH:MM" local time of an instant in `timeZone`. */
export function getLocalTimeString(timeZone: string | null | undefined, at: Date): string {
  const resolved = resolveTimeZone(timeZone);
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: resolved,
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  });
  const parts = formatter.formatToParts(at);
  const hour = (parts.find((p) => p.type === 'hour')?.value ?? '00').padStart(2, '0');
  const minute = (parts.find((p) => p.type === 'minute')?.value ?? '00').padStart(2, '0');
  return `${hour === '24' ? '00' : hour}:${minute}`;
}

/** Adds calendar days to a YYYY-MM-DD string, staying on the calendar (no DST drift). */
export function addCalendarDays(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day));
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

/** Whole calendar days from `fromStr` to `toStr` (positive when `toStr` is later). */
export function calendarDayDiff(fromStr: string, toStr: string): number {
  const toUtcMidnight = (dateStr: string): number => {
    const [year, month, day] = dateStr.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtcMidnight(toStr) - toUtcMidnight(fromStr)) / 86400000);
}
