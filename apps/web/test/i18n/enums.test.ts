// Life OS — Enum label coverage test
// Standards: NFR-L10N-001

import { describe, it, expect } from 'vitest';
import enDict from '../../src/locales/en.json';
import arDict from '../../src/locales/ar.json';
import {
  GOAL_STATUS_KEYS,
  GOAL_VELOCITY_KEYS,
  HABIT_FREQUENCY_KEYS,
  PROJECT_STATUS_KEYS,
  RECURRENCE_KEYS,
  TASK_PRIORITY_KEYS,
  TASK_STATUS_KEYS,
  TIME_OF_DAY_KEYS,
  enumLabel,
  searchMetaLabel,
} from '../../src/lib/i18n/enums';

const CONTRACT_ENUMS: Record<string, { keys: Record<string, string>; values: string[] }> = {
  taskPriority: { keys: TASK_PRIORITY_KEYS, values: ['P1_URGENT', 'P2_HIGH', 'P3_MEDIUM', 'P4_LOW'] },
  taskStatus: { keys: TASK_STATUS_KEYS, values: ['TODO', 'IN_PROGRESS', 'BLOCKED', 'DONE', 'CANCELLED'] },
  recurrence: { keys: RECURRENCE_KEYS, values: ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] },
  projectStatus: {
    keys: PROJECT_STATUS_KEYS,
    values: ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED'],
  },
  goalStatus: { keys: GOAL_STATUS_KEYS, values: ['ACTIVE', 'COMPLETED', 'ARCHIVED'] },
  goalVelocity: { keys: GOAL_VELOCITY_KEYS, values: ['ON_TRACK', 'AT_RISK', 'BEHIND', 'EXPIRED'] },
  habitFrequency: {
    keys: HABIT_FREQUENCY_KEYS,
    values: ['DAILY', 'SPECIFIC_DAYS', 'TARGET_COUNT_PER_WEEK'],
  },
  timeOfDay: {
    keys: TIME_OF_DAY_KEYS,
    values: ['ANY_TIME', 'MORNING', 'AFTERNOON', 'EVENING', 'NIGHT'],
  },
};

function lookup(dict: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, part) => {
    if (acc && typeof acc === 'object' && part in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, dict);
}

describe('Enum labels', () => {
  it('has a label in both languages for every domain enum value', () => {
    for (const [group, { keys, values }] of Object.entries(CONTRACT_ENUMS)) {
      for (const value of values) {
        const key = keys[value];
        expect(key, `${group}.${value} has no dictionary key`).toBeDefined();
        expect(typeof lookup(enDict, key), `missing en label for ${key}`).toBe('string');
        expect(typeof lookup(arDict, key), `missing ar label for ${key}`).toBe('string');
      }
    }
  });

  it('never renders a raw enum value when a label exists', () => {
    const t = (path: string) => {
      const value = lookup(enDict, path);
      return typeof value === 'string' ? value : path;
    };

    expect(enumLabel(t, 'P1_URGENT', TASK_PRIORITY_KEYS)).toBe('Urgent');
    expect(enumLabel(t, 'ON_TRACK', GOAL_VELOCITY_KEYS)).toBe('On track');
    expect(enumLabel(t, 'DAILY', HABIT_FREQUENCY_KEYS)).toBe('Daily');
    expect(enumLabel(t, 'MORNING', TIME_OF_DAY_KEYS)).toBe('Morning');
    expect(enumLabel(t, 'ACTIVE', PROJECT_STATUS_KEYS)).toBe('Active');
    // Unknown values fall back to the raw value rather than an empty string.
    expect(enumLabel(t, 'SOMETHING_NEW', PROJECT_STATUS_KEYS)).toBe('SOMETHING_NEW');
    expect(enumLabel(t, null, PROJECT_STATUS_KEYS)).toBe('');
  });
});

describe('Search result meta', () => {
  const t = (path: string) => {
    const value = lookup(enDict, path);
    return typeof value === 'string' ? value : path;
  };
  const tAr = (path: string) => {
    const value = lookup(arDict, path);
    return typeof value === 'string' ? value : path;
  };

  it('says a task\'s priority, or that it is done, in the reader\'s language', () => {
    expect(searchMetaLabel(t, 'task', 'P1_URGENT')).toBe('Urgent');
    expect(searchMetaLabel(t, 'task', 'DONE')).toBe('Done');
    expect(searchMetaLabel(tAr, 'task', 'P2_HIGH')).toBe('عالية');
  });

  it('says a project\'s status in the reader\'s language', () => {
    expect(searchMetaLabel(t, 'project', 'ON_HOLD')).toBe('On hold');
    expect(searchMetaLabel(tAr, 'project', 'ACTIVE')).toBe('نشط');
  });

  it('leaves a note\'s date alone', () => {
    expect(searchMetaLabel(t, 'note', '2026/12/21')).toBe('2026/12/21');
  });

  it('prints no raw code for any value the route can send', () => {
    const codes = [
      ...Object.keys(TASK_PRIORITY_KEYS),
      ...Object.keys(TASK_STATUS_KEYS),
      ...Object.keys(PROJECT_STATUS_KEYS),
    ];
    for (const code of codes) {
      const type = code in PROJECT_STATUS_KEYS && !(code in TASK_STATUS_KEYS) ? 'project' : 'task';
      expect(searchMetaLabel(t, type, code), `${type}:${code}`).not.toBe(code);
      expect(searchMetaLabel(tAr, type, code), `ar ${type}:${code}`).not.toBe(code);
    }
  });
});

