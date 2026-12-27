// Connected system pure-logic tests: habit consistency + Arabic normalization.
import { describe, expect, it } from 'vitest';
import { calculateHabitConsistency } from '../src/habits/consistency';
import { normalizeSearchText, searchRank } from '../src/connected/types';

const rec = (date: string, recordType = 'REGULAR_COMPLETION') => ({
  timestamp: `${date}T12:00:00.000Z`,
  recordType,
});

describe('calculateHabitConsistency', () => {
  const now = new Date('2026-12-26T12:00:00.000Z'); // Saturday

  it('daily habit: completed / eligible days in window', () => {
    const records = Array.from({ length: 15 }, (_, i) =>
      rec(`2026-12-${String(12 + i).padStart(2, '0')}`));
    const r = calculateHabitConsistency({
      createdAt: '2026-01-01T00:00:00.000Z', schedule: { frequency: 'DAILY' },
      records, timezone: 'UTC', windowDays: 30, now,
    });
    expect(r.eligible).toBe(30);
    expect(r.completed).toBe(15);
    expect(r.percentage).toBe(50);
  });

  it('specific-days habit only counts scheduled weekdays', () => {
    // Mon/Wed/Fri in the 7 days ending Sat 2026-12-26: Mon 21, Wed 23, Fri 25.
    const r = calculateHabitConsistency({
      createdAt: '2026-01-01T00:00:00.000Z',
      schedule: { frequency: 'SPECIFIC_DAYS', targetDaysOfWeek: [1, 3, 5] },
      records: [rec('2026-12-21'), rec('2026-12-23')],
      timezone: 'UTC', windowDays: 7, now,
    });
    expect(r.eligible).toBe(3);
    expect(r.completed).toBe(2);
    expect(r.percentage).toBe(67);
  });

  it('target-count-per-week pro-rates and caps completions', () => {
    const r = calculateHabitConsistency({
      createdAt: '2026-01-01T00:00:00.000Z',
      schedule: { frequency: 'TARGET_COUNT_PER_WEEK', targetCountPerPeriod: 3 },
      records: [rec('2026-12-20'), rec('2026-12-22'), rec('2026-12-24'), rec('2026-12-25')],
      timezone: 'UTC', windowDays: 7, now,
    });
    expect(r.eligible).toBe(3);
    expect(r.completed).toBe(3);
    expect(r.percentage).toBe(100);
  });

  it('window starts at habit creation, not before', () => {
    const r = calculateHabitConsistency({
      createdAt: '2026-12-24T00:00:00.000Z', schedule: { frequency: 'DAILY' },
      records: [rec('2026-12-24'), rec('2026-12-25'), rec('2026-12-26')],
      timezone: 'UTC', windowDays: 30, now,
    });
    expect(r.eligible).toBe(3);
    expect(r.percentage).toBe(100);
  });

  it('paused/archived habits are not measurable (null, not 0 or 100)', () => {
    for (const flags of [{ isPaused: true }, { isArchived: true }]) {
      const r = calculateHabitConsistency({
        createdAt: '2026-01-01T00:00:00.000Z', schedule: { frequency: 'DAILY' },
        records: [rec('2026-12-26')], timezone: 'UTC', now, ...flags,
      });
      expect(r.percentage).toBeNull();
      expect(r.eligible).toBe(0);
    }
  });

  it('slips do not complete a day; unlogged eligible days count against', () => {
    const r = calculateHabitConsistency({
      createdAt: '2026-12-20T00:00:00.000Z', schedule: { frequency: 'DAILY' },
      records: [rec('2026-12-26', 'SLIP')],
      timezone: 'UTC', windowDays: 7, now,
    });
    expect(r.eligible).toBe(7);
    expect(r.completed).toBe(0);
    expect(r.percentage).toBe(0);
  });

  it('resisted triggers and replacement completions count', () => {
    const r = calculateHabitConsistency({
      createdAt: '2026-12-25T00:00:00.000Z', schedule: { frequency: 'DAILY' },
      records: [rec('2026-12-25', 'RESISTED_TRIGGER'), rec('2026-12-26', 'COMPLETED_REPLACEMENT')],
      timezone: 'UTC', windowDays: 30, now,
    });
    expect(r.percentage).toBe(100);
  });

  it('timezone shifts the local day boundary', () => {
    // 2026-12-26T01:00Z is still 2026-12-25 in New York.
    const r = calculateHabitConsistency({
      createdAt: '2026-12-25T00:00:00.000Z', schedule: { frequency: 'DAILY' },
      records: [{ timestamp: '2026-12-26T01:00:00.000Z', recordType: 'REGULAR_COMPLETION' }],
      timezone: 'America/New_York', windowDays: 30,
      now: new Date('2026-12-26T12:00:00.000Z'),
    });
    // Local today = Dec 26, created Dec 24 local (Dec 25 00:00Z = Dec 24 19:00 EST)
    expect(r.completed).toBe(1);
    expect(r.eligible).toBe(3);
  });
});

describe('normalizeSearchText (Arabic-aware)', () => {
  it('strips diacritics and tatweel', () => {
    expect(normalizeSearchText('مَشْرُوعٌ')).toBe(normalizeSearchText('مشروع'));
    expect(normalizeSearchText('مشــروع')).toBe('مشروع');
  });
  it('folds ة/ه, ى/ي, hamza forms', () => {
    expect(normalizeSearchText('مدرسة')).toBe(normalizeSearchText('مدرسه'));
    expect(normalizeSearchText('على')).toBe(normalizeSearchText('علي'));
    expect(normalizeSearchText('إنجاز')).toBe(normalizeSearchText('انجاز'));
  });
  it('folds Arabic-Indic digits', () => {
    expect(normalizeSearchText('هدف ٣')).toBe('هدف 3');
  });
  it('rank: prefix beats substring beats none', () => {
    expect(searchRank('مشروع التسويق', 'مشروع')).toBe(0);
    expect(searchRank('خطة مشروع', 'مشروع')).toBe(1);
    expect(searchRank('هدف صحي', 'مشروع')).toBe(2);
  });
});
