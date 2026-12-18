// Life OS — User Timezone Day Resolution Test Suite
// Standards: FR-HOME-001, FR-HABIT-003, NFR-L10N-001

import { describe, it, expect } from 'vitest';
import {
  getLocalDateString,
  getLocalDayInfo,
  isValidTimeZone,
  localDateStartUtc,
  resolveRequestTimeZone,
  resolveTimeZone,
} from '../../src/lib/timezone';

describe('User timezone day resolution', () => {
  it('rolls the day over at local midnight, not UTC midnight', () => {
    // 21:59 UTC = 23:59 in Cairo (UTC+2 in December)
    expect(getLocalDateString('Africa/Cairo', new Date('2026-12-15T21:59:00Z'))).toBe('2026-12-15');
    // 22:00 UTC = 00:00 the next day in Cairo, which is where the UTC bug rolled over at 02:00
    expect(getLocalDateString('Africa/Cairo', new Date('2026-12-15T22:00:00Z'))).toBe('2026-12-16');
  });

  it('keeps the UTC calendar day for a UTC user', () => {
    expect(getLocalDateString('UTC', new Date('2026-12-15T22:00:00Z'))).toBe('2026-12-15');
  });

  it('handles timezones behind UTC', () => {
    // 02:00 UTC is still 21:00 the previous day in New York (UTC-5 in December)
    expect(getLocalDateString('America/New_York', new Date('2026-12-16T02:00:00Z'))).toBe('2026-12-15');
  });

  it('reports the weekday of the local date', () => {
    expect(getLocalDayInfo('UTC', new Date('2026-12-15T12:00:00Z'))).toEqual({
      dateStr: '2026-12-15',
      dayOfWeek: 2, // Tuesday
    });
    expect(getLocalDayInfo('Africa/Cairo', new Date('2026-12-15T22:00:00Z'))).toEqual({
      dateStr: '2026-12-16',
      dayOfWeek: 3, // Wednesday
    });
  });

  it('falls back to UTC for a missing or invalid timezone', () => {
    expect(resolveTimeZone(undefined)).toBe('UTC');
    expect(resolveTimeZone(null)).toBe('UTC');
    expect(resolveTimeZone('')).toBe('UTC');
    expect(resolveTimeZone('Not/AZone')).toBe('UTC');
    expect(resolveTimeZone('Africa/Cairo')).toBe('Africa/Cairo');
    expect(isValidTimeZone('Europe/London')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
  });

  it('builds date-only boundaries at UTC midnight so @db.Date comparisons stay exact', () => {
    expect(localDateStartUtc('2026-12-16').toISOString()).toBe('2026-12-16T00:00:00.000Z');
  });
});

describe('the zone a request names', () => {
  const withZone = (zone?: string) =>
    new Request('http://localhost:3000/api/home/snapshot', {
      headers: zone ? { 'x-client-timezone': zone } : {},
    });

  it('reads the device zone the client sent', () => {
    expect(resolveRequestTimeZone(withZone('Africa/Cairo'))).toBe('Africa/Cairo');
    expect(resolveRequestTimeZone(withZone('Pacific/Kiritimati'))).toBe('Pacific/Kiritimati');
  });

  it('reads a request that names nothing, or names nonsense, as UTC', () => {
    expect(resolveRequestTimeZone(withZone())).toBe('UTC');
    expect(resolveRequestTimeZone(withZone('Mars/Olympus'))).toBe('UTC');
  });
});
