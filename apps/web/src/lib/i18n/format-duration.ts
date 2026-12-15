// Life OS — Duration and clock formatting for the receipt
// Standards: NFR-L10N-001, AGENTS.md §3.1 (locale-aware numbers and dates)

import type { SupportedLocale } from './index';

const LOCALE_TAGS: Record<SupportedLocale, string> = {
  en: 'en-GB',
  ar: 'ar-EG',
};

/** "9:21 م" / "9:21 pm" — the clock in the receipt header. */
export function formatClock(date: Date, locale: SupportedLocale, timeZone?: string): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale] ?? 'en-GB', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

/** "2:04 ص" — a timestamp shown under the closing stamp. */
export function formatStampTime(date: Date, locale: SupportedLocale, timeZone?: string): string {
  return formatClock(date, locale, timeZone);
}

/**
 * Splits minutes into hours and minutes. Kept separate from the translated
 * string so the caller formats with its own dictionary.
 */
export function splitMinutes(totalMinutes: number): { hours: number; minutes: number } {
  const safe = Math.max(0, Math.round(totalMinutes));
  return { hours: Math.floor(safe / 60), minutes: safe % 60 };
}

/** Milliseconds remaining until `target`, never negative. */
export function millisecondsUntil(target: string | Date, now: Date = new Date()): number {
  const end = target instanceof Date ? target : new Date(target);
  const diff = end.getTime() - now.getTime();
  return Number.isFinite(diff) ? Math.max(0, diff) : 0;
}
