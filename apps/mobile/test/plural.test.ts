// Life OS Mobile — Arabic and English count grammar
// The same mechanism as the web app: six CLDR categories, chosen from the real
// count, with the number only printed where the language wants it.

import { describe, it, expect } from 'vitest';
import ar from '../src/locales/ar.json';
import en from '../src/locales/en.json';
import { resolveTranslation } from '../src/lib/plural';

// Arabic strings carry bidi isolates around their Latin runs and numbers so the
// layout cannot reorder them. These tests are about the count grammar, not the
// direction, so they compare the visible text.
const plain = (value: string) => value.replace(/[\u2066\u2069]/g, '');

const PLURAL_CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;

const BARE_COUNT_KEYS = [
  'receipt.remaining',
  'receipt.stampHint',
  'receipt.tallyDoneValue',
  'receipt.nextDayReady',
  'review.slippedCount',
  'review.slipTimes',
  'review.nextWeek',
  'review.stalled',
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

describe('mobile count grammar', () => {
  it('uses the dual for two and the singular for one', () => {
    expect(plain(resolveTranslation('ar', 'receipt.stampHint', { count: 2, time: '9:21 م' }))).toBe('باقي بندين · 9:21 م');
    expect(plain(resolveTranslation('ar', 'receipt.remaining', { count: 2 }))).toBe('باقي بندين على دفتر النهاردة');
    expect(plain(resolveTranslation('ar', 'receipt.tallyDoneValue', { count: 1 }))).toBe('بند واحد');
    expect(plain(resolveTranslation('ar', 'review.slipTimes', { count: 2 }))).toBe('مرتين');
  });

  it('walks the categories as the count changes', () => {
    expect(plain(resolveTranslation('ar', 'receipt.remaining', { count: 0 }))).toBe('مفيش بنود على دفتر النهاردة');
    // Latin digits, the same numeral system the web app prints.
    expect(plain(resolveTranslation('ar', 'receipt.remaining', { count: 3 }))).toBe('باقي 3 بنود على دفتر النهاردة');
    expect(plain(resolveTranslation('ar', 'receipt.remaining', { count: 11 }))).toBe('باقي 11 بند على دفتر النهاردة');
    expect(plain(resolveTranslation('ar', 'receipt.remaining', { count: 100 }))).toBe('باقي 100 بند على دفتر النهاردة');
  });

  it('makes a fraction agree with its total', () => {
    expect(plain(resolveTranslation('ar', 'receipt.closedCount', { closed: 1, total: 2 }))).toBe('1 من 2 بندين');
    expect(plain(resolveTranslation('ar', 'receipt.closedCount', { closed: 4, total: 6 }))).toBe('4 من 6 بنود مغلقة');
  });

  it('keeps English plural for zero and two and singular for one', () => {
    expect(resolveTranslation('en', 'receipt.stampHint', { count: 1, time: '9:21 pm' })).toBe('1 item left · 9:21 pm');
    expect(resolveTranslation('en', 'receipt.stampHint', { count: 2, time: '9:21 pm' })).toBe('2 items left · 9:21 pm');
    expect(resolveTranslation('en', 'receipt.remaining', { count: 1 })).toBe("1 item left on today's receipt");
  });

  it('gives every counted noun all six forms in both languages', () => {
    for (const [dict, name] of [
      [ar, 'ar'],
      [en, 'en'],
    ] as const) {
      const entries = pluralEntries(dict);
      expect(entries.length, `${name} has counted nouns`).toBeGreaterThanOrEqual(11);
      for (const [path, forms] of entries) {
        for (const category of PLURAL_CATEGORIES) {
          expect(typeof forms[category], `${name}.${path}.${category}`).toBe('string');
          expect((forms[category] ?? '').trim().length, `${name}.${path}.${category}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('writes the dual and the singular in Arabic instead of copying the plural', () => {
    for (const [path, forms] of pluralEntries(ar)) {
      expect(forms.two, `ar.${path}.two was left as the plural`).not.toBe(forms.other);
    }
    for (const path of BARE_COUNT_KEYS) {
      const forms = lookup(ar, path) as Record<string, string>;
      expect(forms.one, `ar.${path}.one was left as the plural`).not.toBe(forms.other);
      expect(forms.two, `ar.${path}.two is not a dual`).toContain('ين');
      expect(forms.one, `ar.${path}.one is not a singular`).toMatch(/واحد/);
    }
  });
});
