// Life OS — Recurrence Engine Tests
// Standards: FR-TASK-006, FR-TASK-007

import { describe, expect, it } from 'vitest';
import { calculateNextOccurrence } from '../../src/lib/services/recurrence.service';

describe('Recurrence Service', () => {
  it('calculates next daily occurrence', () => {
    const due = new Date('2026-10-15T00:00:00.000Z');
    const now = new Date('2026-10-15T12:00:00.000Z');
    const next = calculateNextOccurrence(due, { frequency: 'DAILY', interval: 1 }, now);
    expect(next?.toISOString().slice(0, 10)).toBe('2026-10-16');
  });

  it('calculates daily occurrence with interval > 1 and overdue catch-up', () => {
    const due = new Date('2026-10-10T00:00:00.000Z');
    const now = new Date('2026-10-15T12:00:00.000Z');
    // interval 3: 10th -> 13th -> 16th (first date after now)
    const next = calculateNextOccurrence(due, { frequency: 'DAILY', interval: 3 }, now);
    expect(next?.toISOString().slice(0, 10)).toBe('2026-10-16');
  });

  it('calculates weekly recurrence for specified days of week', () => {
    // 2026-10-15 is Thursday (day 4)
    const due = new Date('2026-10-15T00:00:00.000Z');
    const now = new Date('2026-10-15T12:00:00.000Z');
    // next day: Monday (1) or Friday (5). Next occurrence should be Friday 2026-10-16
    const next = calculateNextOccurrence(
      due,
      { frequency: 'WEEKLY', interval: 1, daysOfWeek: [1, 5] },
      now
    );
    expect(next?.toISOString().slice(0, 10)).toBe('2026-10-16');
  });

  it('calculates monthly recurrence clamping to month-end', () => {
    // Jan 31 -> Feb 28 on a non-leap year (e.g. 2026)
    const due = new Date('2026-01-31T00:00:00.000Z');
    const now = new Date('2026-01-31T12:00:00.000Z');
    const next = calculateNextOccurrence(
      due,
      { frequency: 'MONTHLY', interval: 1, dayOfMonth: 31 },
      now
    );
    expect(next?.toISOString().slice(0, 10)).toBe('2026-02-28');
  });

  it('calculates yearly recurrence clamping Feb 29 on leap year to Feb 28 on non-leap year', () => {
    // Leap year 2024-02-29 -> 2025-02-28
    const due = new Date('2024-02-29T00:00:00.000Z');
    const now = new Date('2024-03-01T00:00:00.000Z');
    const next = calculateNextOccurrence(
      due,
      { frequency: 'YEARLY', interval: 1 },
      now
    );
    expect(next?.toISOString().slice(0, 10)).toBe('2025-02-28');
  });

  it('respects recurrence endDate bound and returns null when exceeded', () => {
    const due = new Date('2026-10-15T00:00:00.000Z');
    const now = new Date('2026-10-15T12:00:00.000Z');
    const next = calculateNextOccurrence(
      due,
      { frequency: 'DAILY', interval: 1, endDate: '2026-10-15T23:59:59.000Z' },
      now
    );
    expect(next).toBeNull();
  });

  it('calculates weekly recurrence defaulting to anchor day when daysOfWeek is empty', () => {
    // 2026-10-15 is Thursday (4)
    const due = new Date('2026-10-15T00:00:00.000Z');
    const now = new Date('2026-10-15T00:00:00.000Z');
    const next = calculateNextOccurrence(
      due,
      { frequency: 'WEEKLY', interval: 1 },
      now
    );
    expect(next?.toISOString().slice(0, 10)).toBe('2026-10-22');
  });

  it('calculates weekly recurrence wrapping to next week with interval > 1', () => {
    // 2026-10-16 is Friday (5). Days = [1, 2] (Mon, Tue). Next should wrap to next week interval
    const due = new Date('2026-10-16T00:00:00.000Z');
    const now = new Date('2026-10-16T00:00:00.000Z');
    const next = calculateNextOccurrence(
      due,
      { frequency: 'WEEKLY', interval: 2, daysOfWeek: [1, 2] },
      now
    );
    // Friday Oct 16 + (7*2 - 5 + 1) = 16 + 10 = Oct 26 (Monday)
    expect(next?.toISOString().slice(0, 10)).toBe('2026-10-26');
  });

  it('handles weekly overdue catch-up cycling multiple weeks', () => {
    // Due 2026-09-01 (Tuesday 2), Now 2026-10-15 (Thursday 4). Days = [2, 5]
    const due = new Date('2026-09-01T00:00:00.000Z');
    const now = new Date('2026-10-15T00:00:00.000Z');
    const next = calculateNextOccurrence(
      due,
      { frequency: 'WEEKLY', interval: 1, daysOfWeek: [2, 5] },
      now
    );
    // Next occurrence on or after Oct 15: Friday Oct 16 (day 5)
    expect(next?.toISOString().slice(0, 10)).toBe('2026-10-16');
  });

  it('calculates monthly recurrence without explicit dayOfMonth defaulting to anchor date', () => {
    const due = new Date('2026-05-15T00:00:00.000Z');
    const now = new Date('2026-05-15T00:00:00.000Z');
    const next = calculateNextOccurrence(
      due,
      { frequency: 'MONTHLY', interval: 2 },
      now
    );
    expect(next?.toISOString().slice(0, 10)).toBe('2026-07-15');
  });

  it('handles monthly overdue catch-up advancing multiple intervals', () => {
    const due = new Date('2026-01-15T00:00:00.000Z');
    const now = new Date('2026-08-10T00:00:00.000Z');
    const next = calculateNextOccurrence(
      due,
      { frequency: 'MONTHLY', interval: 3, dayOfMonth: 15 },
      now
    );
    // Jan 15 -> Apr 15 -> Jul 15 -> Oct 15
    expect(next?.toISOString().slice(0, 10)).toBe('2026-10-15');
  });

  it('handles yearly recurrence with explicit monthOfYear and dayOfMonth', () => {
    const due = new Date('2026-04-10T00:00:00.000Z');
    const now = new Date('2026-04-10T00:00:00.000Z');
    const next = calculateNextOccurrence(
      due,
      { frequency: 'YEARLY', interval: 1, monthOfYear: 8, dayOfMonth: 25 },
      now
    );
    expect(next?.toISOString().slice(0, 10)).toBe('2027-08-25');
  });

  it('handles yearly overdue catch-up advancing multiple years', () => {
    const due = new Date('2020-06-15T00:00:00.000Z');
    const now = new Date('2026-10-15T00:00:00.000Z');
    const next = calculateNextOccurrence(
      due,
      { frequency: 'YEARLY', interval: 2 },
      now
    );
    // 2020 -> 2022 -> 2024 -> 2026 (June 15 is < Oct 15) -> 2028-06-15
    expect(next?.toISOString().slice(0, 10)).toBe('2028-06-15');
  });

  it('returns null for unrecognized recurrence frequency', () => {
    const due = new Date('2026-10-15T00:00:00.000Z');
    const next = calculateNextOccurrence(due, { frequency: 'UNKNOWN' as any, interval: 1 });
    expect(next).toBeNull();
  });
});
