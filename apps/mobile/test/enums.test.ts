// Life OS Mobile — Enum Label Coverage Tests
// Standards: NFR-L10N-001

import { describe, it, expect } from 'vitest';
import en from '../src/locales/en.json';
import ar from '../src/locales/ar.json';
import {
  PROJECT_STATUS_KEYS,
  RECURRENCE_KEYS,
  TASK_PRIORITY_KEYS,
  TASK_STATUS_KEYS,
  enumLabel,
  searchMetaLabel,
} from '../src/lib/enums';

const DICTIONARIES = { en, ar } as Record<string, Record<string, unknown>>;

function lookup(dict: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((current, part) => {
    if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      return (current as Record<string, unknown>)[part];
    }
    return undefined;
  }, dict);
}

const MAPS = {
  TASK_PRIORITY_KEYS,
  TASK_STATUS_KEYS,
  RECURRENCE_KEYS,
  PROJECT_STATUS_KEYS,
};

describe('Mobile enum labels', () => {
  it('has a dictionary entry for every enum value in both languages', () => {
    for (const [name, map] of Object.entries(MAPS)) {
      for (const [value, path] of Object.entries(map)) {
        for (const [locale, dict] of Object.entries(DICTIONARIES)) {
          const entry = lookup(dict, path);
          expect(typeof entry, `${name}.${value} missing in ${locale} (${path})`).toBe('string');
          expect(entry).not.toBe('');
        }
      }
    }
  });

  it('covers every contract enum value the screens render', () => {
    expect(Object.keys(TASK_PRIORITY_KEYS).sort()).toEqual([
      'P1_URGENT',
      'P2_HIGH',
      'P3_MEDIUM',
      'P4_LOW',
    ]);
    expect(Object.keys(TASK_STATUS_KEYS).sort()).toEqual([
      'BLOCKED',
      'CANCELLED',
      'DONE',
      'IN_PROGRESS',
      'TODO',
    ]);
    expect(Object.keys(RECURRENCE_KEYS).sort()).toEqual([
      'DAILY',
      'MONTHLY',
      'WEEKLY',
      'YEARLY',
    ]);
    expect(Object.keys(PROJECT_STATUS_KEYS).sort()).toEqual([
      'ACTIVE',
      'ARCHIVED',
      'COMPLETED',
      'DROPPED',
      'ON_HOLD',
      'PLANNING',
    ]);
  });

  it('resolves a localized label instead of the raw value', () => {
    const t = (path: string) => String(lookup(en, path) ?? path);
    const tAr = (path: string) => String(lookup(ar, path) ?? path);

    // The word alone: the row already says which field this is, and a label
    // that carried the Latin code printed the priority twice ("P2 · مرتفعة").
    expect(enumLabel(t, 'P1_URGENT', TASK_PRIORITY_KEYS)).toBe('Urgent');
    expect(enumLabel(tAr, 'P2_HIGH', TASK_PRIORITY_KEYS)).toBe('مرتفعة');
    expect(enumLabel(t, 'ON_HOLD', PROJECT_STATUS_KEYS)).toBe('On Hold');
    expect(enumLabel(t, 'ARCHIVED', PROJECT_STATUS_KEYS)).toBe('Archived');
    expect(enumLabel(tAr, 'DAILY', RECURRENCE_KEYS)).not.toBe('DAILY');
  });

  it('falls back to the raw value when the dictionary has no entry', () => {
    const t = (path: string) => path;
    expect(enumLabel(t, 'SOMETHING_NEW', TASK_STATUS_KEYS)).toBe('SOMETHING_NEW');
    expect(enumLabel(t, undefined, TASK_STATUS_KEYS)).toBe('');
  });
});

describe('Mobile search result meta', () => {
  const t = (path: string) => String(lookup(en, path) ?? path);
  const tAr = (path: string) => String(lookup(ar, path) ?? path);

  it('says a task\'s priority, or that it is done, in the reader\'s language', () => {
    expect(searchMetaLabel(t, 'task', 'P1_URGENT')).toBe('Urgent');
    expect(searchMetaLabel(t, 'task', 'DONE')).toBe('Done');
    expect(searchMetaLabel(tAr, 'task', 'P2_HIGH')).toBe('مرتفعة');
  });

  it('says a project\'s status in the reader\'s language', () => {
    expect(searchMetaLabel(t, 'project', 'DROPPED')).toBe('Dropped');
    expect(searchMetaLabel(tAr, 'project', 'ACTIVE')).toBe('نشط');
  });

  it('leaves a note\'s date alone', () => {
    expect(searchMetaLabel(t, 'note', '2026/12/21')).toBe('2026/12/21');
  });
});

