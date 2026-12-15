// Life OS Mobile — Receipt and review formatting helpers
// Standards: FR-HOME-006, NFR-L10N-001
//
// Pure functions so the receipt's numbers are testable without a renderer, and
// so the mobile client presents exactly what the API computed.

export type TranslateFn = (path: string, params?: Record<string, string | number>) => string;

export interface MinuteParts {
  readonly hours: number;
  readonly minutes: number;
}

/** Splits minutes into hours and minutes, never negative. */
export function splitMinutes(totalMinutes: number): MinuteParts {
  const safe = Math.max(0, Math.round(totalMinutes));
  return { hours: Math.floor(safe / 60), minutes: safe % 60 };
}

/** Milliseconds remaining until an instant, never negative. */
export function millisecondsUntil(target: string | Date, now: Date = new Date()): number {
  const end = target instanceof Date ? target : new Date(target);
  const diff = end.getTime() - now.getTime();
  return Number.isFinite(diff) ? Math.max(0, diff) : 0;
}

/** "1س 15د" / "1h 15m" for a countdown or a tally. */
export function formatDuration(t: TranslateFn, totalMinutes: number): string {
  const { hours, minutes } = splitMinutes(totalMinutes);
  return t('receipt.duration', { hours, minutes });
}

/** The countdown to the end of the day, from milliseconds remaining. */
export function formatCountdown(t: TranslateFn, remainingMs: number): string {
  return formatDuration(t, Math.ceil(remainingMs / 60_000));
}

/** "20 د" / "20m" for a single receipt line. */
export function formatLineDuration(t: TranslateFn, minutes: number): string {
  const parts = splitMinutes(minutes);
  return parts.hours > 0 ? formatDuration(t, minutes) : `${parts.minutes} ${t('receipt.minutesShort')}`;
}

/** "3 مرات" / "twice" for a slipped item. */
export function formatSlipCount(t: TranslateFn, count: number): string {
  return count === 2 ? t('review.slipTwice') : t('review.slipTimes', { count });
}

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

/** Dictionary key for a weekday number (0 = Sunday). */
export function weekdayKey(dayOfWeek: number): string {
  const safe = ((dayOfWeek % 7) + 7) % 7;
  return `enums.weekday.${WEEKDAY_KEYS[safe]}`;
}

/** 0 = Sunday ... 6 = Saturday for a YYYY-MM-DD string. */
export function dayOfWeekOf(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Adds calendar days to a YYYY-MM-DD string without drifting over a month end. */
export function addDays(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day));
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

/** "6 من 9" for a project's done-of-planned ratio. */
export function formatRatio(t: TranslateFn, done: number, planned: number): string {
  return t('review.doneOfPlanned', { done, planned });
}

/** The stamp hint: "باقي 3 بنود · 1س 15د". */
export function formatStampHint(t: TranslateFn, openCount: number, remainingMs: number): string {
  return t('receipt.stampHint', {
    count: openCount,
    time: formatCountdown(t, remainingMs),
  });
}
