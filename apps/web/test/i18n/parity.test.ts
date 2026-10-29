import { describe, it, expect } from 'vitest';
import enDict from '../../src/locales/en.json';
import arDict from '../../src/locales/ar.json';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(obj)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenKeys(value as Record<string, unknown>, fullPath));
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
});
