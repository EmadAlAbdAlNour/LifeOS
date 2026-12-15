// Life OS — Local day boundaries (unit)
// Standards: FR-HOME-001, NFR-L10N-001
//
// "End of the day" must be the user's local midnight, not the server's.

import { describe, it, expect } from 'vitest';
import {
  addCalendarDays,
  calendarDayDiff,
  localDayEndUtc,
  localDayStartUtc,
  getLocalDateString,
  getLocalTimeString,
  zonedDateTimeToUtc,
} from '../../src/lib/timezone';

describe('local day boundaries', () => {
  it('ends the Cairo day at 22:00 UTC (EET is UTC+2)', () => {
    expect(localDayEndUtc('2026-12-15', 'Africa/Cairo').toISOString()).toBe('2026-12-15T22:00:00.000Z');
    expect(localDayStartUtc('2026-12-15', 'Africa/Cairo').toISOString()).toBe('2026-12-14T22:00:00.000Z');
  });

  it('follows daylight saving for a zone that has it', () => {
    expect(localDayEndUtc('2026-07-01', 'Europe/London').toISOString()).toBe('2026-07-01T23:00:00.000Z');
    expect(localDayEndUtc('2026-01-15', 'Europe/London').toISOString()).toBe('2026-01-16T00:00:00.000Z');
  });

  it('falls back to UTC for an unknown zone instead of throwing', () => {
    expect(localDayEndUtc('2026-12-15', 'Not/AZone').toISOString()).toBe('2026-12-16T00:00:00.000Z');
  });

  it('round-trips a wall-clock time back to its own local date', () => {
    const instant = zonedDateTimeToUtc('2026-12-15', '09:30', 'Africa/Cairo');
    expect(getLocalDateString('Africa/Cairo', instant)).toBe('2026-12-15');
    expect(getLocalTimeString('Africa/Cairo', instant)).toBe('09:30');
  });
});

describe('calendar arithmetic', () => {
  it('adds days without drifting across a month end', () => {
    expect(addCalendarDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addCalendarDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('measures whole days between two dates', () => {
    expect(calendarDayDiff('2026-12-14', '2026-12-20')).toBe(6);
    expect(calendarDayDiff('2026-12-20', '2026-12-14')).toBe(-6);
    expect(calendarDayDiff('2026-12-15', '2026-12-15')).toBe(0);
  });
});
