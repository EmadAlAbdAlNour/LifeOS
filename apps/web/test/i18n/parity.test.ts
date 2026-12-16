import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import enDict from '../../src/locales/en.json';
import arDict from '../../src/locales/ar.json';

const PLURAL_CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'];

// A counted noun is stored as a map of CLDR category to form rather than a
// single string, so its path is a key in its own right ("receipt.remaining")
// on top of its per-category leaves ("receipt.remaining.two"). Recording both
// keeps parity and the t()-coverage check honest without special-casing them
// at every call site.
function flattenKeys(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(obj)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const nested = value as Record<string, unknown>;
      const nestedKeys = Object.keys(nested);
      if (nestedKeys.length > 0 && nestedKeys.every((k) => PLURAL_CATEGORIES.includes(k))) {
        result[fullPath] = '(plural)';
      }
      Object.assign(result, flattenKeys(nested, fullPath));
    } else if (typeof value === 'string') {
      result[fullPath] = value;
    }
  }

  return result;
}

describe('Localization Dictionary Parity (FR-I18N-001, FR-I18N-008)', () => {
  const enFlat = flattenKeys(enDict as Record<string, unknown>);
  const arFlat = flattenKeys(arDict as Record<string, unknown>);

  it('has identical set of translation keys between English and Arabic dictionaries', () => {
    const enKeys = Object.keys(enFlat).sort();
    const arKeys = Object.keys(arFlat).sort();

    expect(enKeys).toEqual(arKeys);
  });

  it('contains zero empty string values in English dictionary', () => {
    for (const [key, val] of Object.entries(enFlat)) {
      expect(val.trim().length, `Empty English key: ${key}`).toBeGreaterThan(0);
    }
  });

  it('contains zero empty string values in Arabic dictionary', () => {
    for (const [key, val] of Object.entries(arFlat)) {
      expect(val.trim().length, `Empty Arabic key: ${key}`).toBeGreaterThan(0);
    }
  });

  it('covers all eight core views and navigation items', () => {
    const requiredDomains = [
      'common',
      'nav',
      'theme',
      'language',
      'currency',
      'home',
      'tasks',
      'projects',
      'goals',
      'habits',
      'finances',
      'notes',
      'settings',
      'auth',
    ];

    for (const domain of requiredDomains) {
      expect(enDict).toHaveProperty(domain);
      expect(arDict).toHaveProperty(domain);
    }
  });

  it('guarantees that every t() key referenced across web source files is defined', () => {
    const usedKeys = new Set<string>();

    function scan(dir: string) {
      for (const f of fs.readdirSync(dir)) {
        if (f === 'node_modules' || f === '.next') continue;
        const full = path.join(dir, f);
        if (fs.statSync(full).isDirectory()) scan(full);
        else if (f.endsWith('.tsx') || f.endsWith('.ts')) {
          const code = fs.readFileSync(full, 'utf8');
          const r1 = /\bt\(\s*['"]([a-zA-Z0-9_.]+)['"]/g;
          let m;
          while ((m = r1.exec(code)) !== null) usedKeys.add(m[1]);
          const r2 = /translationKey:\s*['"]([a-zA-Z0-9_.]+)['"]/g;
          while ((m = r2.exec(code)) !== null) usedKeys.add(m[1]);
        }
      }
    }

    scan(path.resolve(__dirname, '../../src'));

    const missingInEn = Array.from(usedKeys).filter((k) => !(k in enFlat));
    const missingInAr = Array.from(usedKeys).filter((k) => !(k in arFlat));

    expect(missingInEn, `Missing keys in English: ${missingInEn.join(', ')}`).toEqual([]);
    expect(missingInAr, `Missing keys in Arabic: ${missingInAr.join(', ')}`).toEqual([]);
  });
});
