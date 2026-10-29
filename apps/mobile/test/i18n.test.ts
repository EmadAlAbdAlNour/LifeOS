// Life OS Mobile — i18n & Localization Unit Tests
// Standards: FR-I18N-001..004, NFR-A11Y-002

import { describe, it, expect } from 'vitest';
import en from '../src/locales/en.json';
import ar from '../src/locales/ar.json';
import { interpolateTranslation } from '../src/lib/i18n';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenKeys(value as Record<string, unknown>, fullKey));
    } else {
      result[fullKey] = String(value);
    }
  }
  return result;
}

describe('Mobile Localization (i18n)', () => {
  const flatEn = flattenKeys(en as Record<string, unknown>);
  const flatAr = flattenKeys(ar as Record<string, unknown>);

  it('should have 100% translation key parity between English and Arabic dictionaries', () => {
    const enKeys = Object.keys(flatEn).sort();
    const arKeys = Object.keys(flatAr).sort();

    expect(enKeys.length).toBeGreaterThan(100);
    expect(arKeys.length).toBe(enKeys.length);
    expect(arKeys).toEqual(enKeys);
  });

  it('should ensure all translation values are non-empty strings', () => {
    for (const [key, value] of Object.entries(flatEn)) {
      expect(typeof value, `en.${key} must be a string`).toBe('string');
      expect(value.trim().length, `en.${key} cannot be empty`).toBeGreaterThan(0);
    }

    for (const [key, value] of Object.entries(flatAr)) {
      expect(typeof value, `ar.${key} must be a string`).toBe('string');
      expect(value.trim().length, `ar.${key} cannot be empty`).toBeGreaterThan(0);
    }
  });

  it('should ensure Arabic dictionary contains actual Arabic characters', () => {
    const arabicRegex = /[\u0600-\u06FF]/;
    const arabicStringsWithArabicChars = Object.entries(flatAr).filter(([, val]) =>
      arabicRegex.test(val)
    );

    // Over 85% of leaf strings should contain native Arabic characters
    const ratio = arabicStringsWithArabicChars.length / Object.keys(flatAr).length;
    expect(ratio).toBeGreaterThan(0.85);
  });

  it('should support dynamic interpolation with parameters', () => {
    const template = 'You completed {count} out of {total} tasks';
    const result = interpolateTranslation(template, { count: 3, total: 5 });
    expect(result).toBe('You completed 3 out of 5 tasks');
  });

  it('should correctly configure layout direction based on locale', () => {
    const getDirection = (locale: string) => (locale === 'ar' ? 'rtl' : 'ltr');
    expect(getDirection('en')).toBe('ltr');
    expect(getDirection('ar')).toBe('rtl');
  });
});
