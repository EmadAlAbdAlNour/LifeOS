// Life OS — Locale-aware date formatting test
// Standards: NFR-L10N-001

import { describe, it, expect } from 'vitest';
import { formatDate, formatDateTime } from '../../src/lib/i18n/format-date';

describe('formatDate', () => {
  it('formats every date year first, in one order for both languages', () => {
    expect(formatDate('2026-12-15', 'en')).toBe('2026/12/15');
    expect(formatDate('2026-12-15', 'ar')).toBe('2026/12/15');
  });

  it('pads month and day so the parts line up', () => {
    expect(formatDate('2026-01-05', 'en')).toBe('2026/01/05');
    expect(formatDate('2026-01-05', 'ar')).toBe('2026/01/05');
  });

  it('carries no right-to-left marks, which flipped the order in context', () => {
    expect(formatDate('2026-12-15', 'ar')).not.toContain('\u200f');
  });

  it('formats Arabic dates with the same order and Latin digits', () => {
    const formatted = formatDate('2026-12-15', 'ar');
    expect(formatted).not.toBe('12/15/2026');
    expect(formatted).toMatch(/^\d{4}\/\d{2}\/\d{2}$/);
  });

  it('accepts full ISO timestamps and keeps the calendar date', () => {
    expect(formatDate('2026-12-15T23:30:00.000Z', 'en')).toBe('2026/12/15');
  });

  it('returns an empty string for missing values', () => {
    expect(formatDate(null, 'en')).toBe('');
    expect(formatDate(undefined, 'ar')).toBe('');
  });

  it('formats a moment with the same order and the 24-hour clock', () => {
    expect(formatDateTime('2026-12-15T21:05:00.000Z', 'en')).toBe('2026/12/15 21:05');
    expect(formatDateTime('2026-12-15T21:05:00.000Z', 'ar')).toBe('2026/12/15 21:05');
    expect(formatDateTime(null, 'en')).toBe('');
  });
});
