// Life OS — Arabic and English count grammar
// A count and its noun cannot be two independent decisions: Arabic has six
// CLDR categories and the noun changes in each, so "٢ بنود" and "١١ بنود" are
// both wrong. These tests hold the mechanism (category selection, and the
// number that selects it) and the dictionary (every counted noun carries its
// own forms, including the dual).

import { describe, it, expect } from 'vitest';
import arDict from '../../src/locales/ar.json';
import enDict from '../../src/locales/en.json';
import { resolveTranslation } from '../../src/lib/i18n/plural';

// Arabic strings carry bidi isolates around their Latin runs and numbers so the
// layout cannot reorder them. These tests are about the count grammar, not the
// direction, so they compare the visible text.
const plain = (value: string) => value.replace(/[\u2066\u2069]/g, '');

const PLURAL_CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;

// Keys where the form is a bare count and its noun, so one and two must not
// print the numeral: the noun itself is the number ("بندين", not "٢ بندين").
const BARE_COUNT_KEYS = [
  'receipt.remaining',
  'receipt.confirmBody',
  'receipt.stampHint',
  'receipt.tallyDoneValue',
  'receipt.nextDayReady',
  'review.slippedCount',
  'review.slipTimes',
  'review.nextWeek',
  'review.lostTimeUnplanned',
  'review.stalled',
  'receipt.weekDayOpen',
  'receipt.weekDone',
];

function lookup(dict: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, part) => {
    if (acc && typeof acc === 'object' && part in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, dict);
}

function pluralEntries(dict: unknown): Array<[string, Record<string, string>]> {
  const out: Array<[string, Record<string, string>]> = [];
  function walk(node: unknown, path: string) {
    if (!node || typeof node !== 'object') return;
    const keys = Object.keys(node as Record<string, unknown>);
    if (keys.every((k) => (PLURAL_CATEGORIES as readonly string[]).includes(k))) {
      out.push([path, node as Record<string, string>]);
      return;
    }
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      walk(v, path ? `${path}.${k}` : k);
    }
  }
  walk(dict, '');
  return out;
}

describe('Arabic count grammar', () => {
  it('uses the dual for two and the singular for one instead of a numeral and a plural noun', () => {
    expect(resolveTranslation('ar', 'receipt.stampHint', { count: 2 })).toBe('باقي بندين');
    expect(resolveTranslation('ar', 'receipt.stampHint', { count: 1 })).toBe('باقي بند واحد');
    expect(resolveTranslation('ar', 'receipt.remaining', { count: 2 })).toBe('باقي بندين على دفتر النهاردة');
    expect(resolveTranslation('ar', 'receipt.confirmBody', { count: 2 })).toBe(
      'لسه فيه بندين مفتوحين على الدفتر. تقفل اليوم برضو؟'
    );
  });

  it('walks all six categories as the count changes', () => {
    // zero, one, two, few (3-10), many (11-99), other (100, 101, 102, 200)
    expect(plain(resolveTranslation('ar', 'receipt.stampHint', { count: 0 }))).toBe('مفيش حاجة باقية');
    expect(plain(resolveTranslation('ar', 'receipt.stampHint', { count: 3 }))).toBe('باقي 3 بنود');
    expect(plain(resolveTranslation('ar', 'receipt.stampHint', { count: 10 }))).toBe('باقي 10 بنود');
    expect(plain(resolveTranslation('ar', 'receipt.stampHint', { count: 11 }))).toBe('باقي 11 بند');
    expect(plain(resolveTranslation('ar', 'receipt.stampHint', { count: 25 }))).toBe('باقي 25 بند');
    expect(plain(resolveTranslation('ar', 'receipt.stampHint', { count: 100 }))).toBe('باقي 100 بند');
    expect(plain(resolveTranslation('ar', 'receipt.stampHint', { count: 101 }))).toBe('باقي 101 بند');
    expect(plain(resolveTranslation('ar', 'receipt.stampHint', { count: 103 }))).toBe('باقي 103 بنود');
  });

  it('makes a fraction agree with its total, not with the closed part', () => {
    expect(plain(resolveTranslation('ar', 'receipt.closedCount', { closed: 1, total: 2 }))).toBe('1 من 2 بندين');
    expect(plain(resolveTranslation('ar', 'receipt.closedCount', { closed: 0, total: 1 }))).toBe('0 من 1 بند');
    expect(plain(resolveTranslation('ar', 'receipt.closedCount', { closed: 4, total: 6 }))).toBe('4 من 6 بنود مغلقة');
    expect(plain(resolveTranslation('ar', 'receipt.closedCount', { closed: 9, total: 12 }))).toBe('9 من 12 بند مغلق');
  });
});

describe('English count grammar', () => {
  it('keeps the plural for zero and two and the singular for one', () => {
    expect(resolveTranslation('en', 'receipt.stampHint', { count: 1 })).toBe('1 item left');
    expect(resolveTranslation('en', 'receipt.stampHint', { count: 2 })).toBe('2 items left');
    expect(resolveTranslation('en', 'receipt.remaining', { count: 1 })).toBe('1 item left on today\'s receipt');
    expect(resolveTranslation('en', 'receipt.confirmBody', { count: 3 })).toBe(
      '3 items on the receipt are still open. Close the day anyway?'
    );
  });
});

describe('counted nouns in the dictionaries', () => {
  it('gives every counted noun all six forms in both languages', () => {
    for (const [dict, name] of [
      [arDict, 'ar'],
      [enDict, 'en'],
    ] as const) {
      const entries = pluralEntries(dict);
      expect(entries.length, `${name} has counted nouns`).toBeGreaterThanOrEqual(17);
      for (const [path, forms] of entries) {
        for (const category of PLURAL_CATEGORIES) {
          expect(typeof forms[category], `${name}.${path}.${category}`).toBe('string');
          expect((forms[category] ?? '').trim().length, `${name}.${path}.${category}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('writes the dual and the singular in Arabic instead of copying the plural', () => {
    // The dual is always its own word, so no Arabic entry may reuse the plural
    // form for two.
    for (const [path, forms] of pluralEntries(arDict)) {
      expect(forms.two, `ar.${path}.two was left as the plural`).not.toBe(forms.other);
    }
    // A bare count is written in the noun itself, so those forms carry the
    // singular and the dual explicitly. (A fraction can share its singular
    // with the plural: "{closed} of {total} يوم" is right at 1 and at 11.)
    for (const path of BARE_COUNT_KEYS) {
      const forms = lookup(arDict, path) as Record<string, string>;
      expect(forms.one, `ar.${path}.one was left as the plural`).not.toBe(forms.other);
      expect(forms.two, `ar.${path}.two is not a dual`).toContain('ين');
      expect(forms.one, `ar.${path}.one is not a singular`).toMatch(/واحد/);
    }
  });

  it('never prints a numeral in front of an Arabic dual or singular', () => {
    for (const path of BARE_COUNT_KEYS) {
      const forms = lookup(arDict, path) as Record<string, string>;
      const selector = path === 'review.stalled' ? '{days}' : '{count}';
      expect(forms.two, `ar.${path}.two`).not.toContain(selector);
      expect(forms.one, `ar.${path}.one`).not.toContain(selector);
    }
  });

  it('keeps a non-plural entry a plain string', () => {
    expect(resolveTranslation('ar', 'receipt.confirmAction')).toBe('اقفل اليوم');
    expect(resolveTranslation('ar', 'receipt.confirmCancel')).toBe('لسه فيه شغل');
    expect(resolveTranslation('en', 'receipt.confirmCancel')).toBe('Still working');
  });
});
