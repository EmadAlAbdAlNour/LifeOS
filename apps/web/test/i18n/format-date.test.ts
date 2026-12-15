// Life OS — Locale-aware date formatting test
// Standards: NFR-L10N-001

import { describe, it, expect } from 'vitest';
import { formatDate } from '../../src/lib/i18n/format-date';

describe('formatDate', () => {
  it('formats English dates as day first, not the US M/D/YYYY default', () => {
    expect(formatDate('2026-12-15', 'en')).toBe('15/12/2026');
  });

  it('formats Arabic dates in Arabic with Arabic-Indic digits', () => {
    const formatted = formatDate('2026-12-15', 'ar');
    expect(formatted).not.toBe('12/15/2026');
    expect(formatted).toMatch(/[٠-٩]/);
  });

  it('accepts full ISO timestamps and keeps the calendar date', () => {
    expect(formatDate('2026-12-15T23:30:00.000Z', 'en')).toBe('15/12/2026');
  });

  it('returns an empty string for missing values', () => {
    expect(formatDate(null, 'en')).toBe('');
    expect(formatDate(undefined, 'ar')).toBe('');
  });
});
