// Life OS — Locale-aware date formatting
// Standards: NFR-L10N-001, AGENTS.md §3.1
//
// Dates were rendered with the browser default (M/D/YYYY) even in the Arabic
// UI. Everything user-facing now formats through here so the calendar follows
// the interface language.

import type { SupportedLocale } from './index';

/**
 * Formats a date-only value (YYYY-MM-DD or a full ISO timestamp) for display.
 * Arabic uses ar-EG, which yields Arabic-Indic digits and matches the digits
 * formatMoneyDisplay already uses for amounts.
 */
export function formatDate(
  isoDate: string | null | undefined,
  locale: SupportedLocale
): string {
  if (!isoDate) return '';

  const dateOnly = isoDate.slice(0, 10);
  const [year, month, day] = dateOnly.split('-').map(Number);
  if (!year || !month || !day) return isoDate;

  // Date-only values are calendar dates, so format them at UTC midnight to
  // avoid a timezone shift moving them a day.
  const date = new Date(Date.UTC(year, month - 1, day));

  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    timeZone: 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
