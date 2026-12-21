// Life OS Mobile — Receipt formatting helpers (unit)
// Standards: FR-HOME-006, NFR-L10N-001

import { describe, it, expect } from 'vitest';
import {
  addDays,
  dayOfWeekOf,
  formatCountdown,
  formatDuration,
  formatLineDuration,
  formatRatio,
  formatSlipCount,
  formatStampHint,
  millisecondsUntil,
  localMonthString,
  localTodayString,
  splitMinutes,
  weekdayKey,
} from '../src/lib/receipt-format';

/** Minimal stand-in for the dictionary: interpolates {param} like the app does. */
const t = (path: string, params?: Record<string, string | number>) => {
  const templates: Record<string, string> = {
    'receipt.duration': '{hours}h {minutes}m',
    'receipt.minutesShort': 'm',
    'receipt.stampHint': '{count} items left · {time}',
    'review.slipTimes': '{count} times',
    'review.slipTwice': 'twice',
    'review.doneOfPlanned': '{done} of {planned}',
    'enums.weekday.sun': 'Sun',
    'enums.weekday.mon': 'Mon',
  };
  const template = templates[path] ?? path;
  if (!params) return template;
  return Object.entries(params).reduce(
    (acc, [key, value]) => acc.replace(new RegExp(`\\{${key}\\}`, 'g'), String(value)),
    template
  );
};

describe('durations', () => {
  it('splits minutes into hours and minutes', () => {
    expect(splitMinutes(75)).toEqual({ hours: 1, minutes: 15 });
    expect(splitMinutes(-10)).toEqual({ hours: 0, minutes: 0 });
  });

  it('formats a line duration, keeping the short form under an hour', () => {
    expect(formatLineDuration(t, 20)).toBe('20 m');
    expect(formatLineDuration(t, 75)).toBe('1h 15m');
  });

  it('formats a countdown from milliseconds', () => {
    expect(formatCountdown(t, 45 * 60_000)).toBe('0h 45m');
    expect(formatDuration(t, 135)).toBe('2h 15m');
  });

  it('never counts down past zero', () => {
    expect(millisecondsUntil(new Date(Date.now() - 60_000))).toBe(0);
  });

  it('builds the stamp hint from the open count and the time left', () => {
    expect(formatStampHint(t, 3, 75 * 60_000)).toBe('3 items left · 1h 15m');
  });
});

describe('review labels', () => {
  it('says "twice" for two slips and a count above that', () => {
    expect(formatSlipCount(t, 2)).toBe('twice');
    expect(formatSlipCount(t, 3)).toBe('3 times');
  });

  it('formats done of planned', () => {
    expect(formatRatio(t, 12, 13)).toBe('12 of 13');
  });

  it('maps weekday numbers to dictionary keys, including negatives', () => {
    expect(weekdayKey(0)).toBe('enums.weekday.sun');
    expect(weekdayKey(1)).toBe('enums.weekday.mon');
    expect(weekdayKey(-6)).toBe('enums.weekday.mon');
  });
});

describe('calendar helpers', () => {
  it('reads the weekday from the date string', () => {
    expect(dayOfWeekOf('2026-12-14')).toBe(1);
    expect(dayOfWeekOf('2026-12-20')).toBe(0);
  });

  it('uses local calendar date and month without converting through UTC', () => {
    const local = new Date(2026, 11, 21, 0, 15, 0);
    expect(localTodayString(local)).toBe('2026-12-21');
    expect(localMonthString(local)).toBe('2026-12');
  });

  it('adds days without drifting over a month end', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});
