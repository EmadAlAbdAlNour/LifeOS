// Life OS — Duration and clock formatting for the receipt
// Standards: NFR-L10N-001, AGENTS.md §3.1 (locale-aware numbers and dates)

import type { SupportedLocale } from './index';

const LOCALE_TAGS: Record<SupportedLocale, string> = {
  en: 'en-GB',
  ar: 'ar-EG',
};

/** "9" / "\u0669" — a bare number rendered outside a translated string. */
export function formatNumber(
  value: number,
  locale: SupportedLocale,
  options: { grouping?: boolean; maximumFractionDigits?: number } = {}
): string {
  return new Intl.NumberFormat(LOCALE_TAGS[locale] ?? 'en-GB', {
    useGrouping: options.grouping ?? false,
    maximumFractionDigits: options.maximumFractionDigits ?? 3,
    numberingSystem: 'latn',
  }).format(value);
}

/** "86%" — one token, so the percent sign never crosses to the other side of
 *  the number in a right-to-left line. Every screen prints percentages through
 *  this, never as a number and a "%" in two JSX children. */
export function formatPercent(
  value: number,
  locale: SupportedLocale,
  options: { grouping?: boolean } = {}
): string {
  // One rule for a proportion on both platforms: at most one decimal, and a
  // whole number prints without one (62%, 43.5%).
  return `\u2066${formatNumber(value, locale, { ...options, maximumFractionDigits: 1 })}%\u2069`;
}

/** "#فكرة" — one place for the tag form. The browser already puts the neutral
 *  hash on the right of an Arabic word; this keeps that true if a screen ever
 *  renders a tag without the bidi-isolating wrapper. */
export function formatHashtag(tag: string): string {
  // A thin space after the hash. At chip size the hash is a mark at the far
  // edge of the text, and readers take it for a trailing character; the gap
  // gives it enough presence to read as the prefix it is.
  return `#\u2009${tag}`;
}

/** "9:21 م" / "9:21 pm" — the clock in the receipt header. */
export function formatClock(date: Date, locale: SupportedLocale, timeZone?: string): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale] ?? 'en-GB', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    numberingSystem: 'latn',
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

/** "12:30" -> "١٢:٣٠ م" — a wall-clock time the API sends as a plain string. */
export function formatClockTime(time: string, locale: SupportedLocale): string {
  const [hour, minute] = time.split(':').map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return time;
  return formatClock(new Date(2000, 0, 1, hour, minute, 0, 0), locale);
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
