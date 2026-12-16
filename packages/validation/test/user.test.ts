import { describe, expect, it } from 'vitest';
import { updateUserPreferencesSchema } from '../src/user';

describe('User Preferences Validation Schemas (packages/validation)', () => {
  it('accepts valid preference updates', () => {
    const prefs = updateUserPreferencesSchema.parse({
      locale: 'ar',
      theme: 'DARK',
      defaultCurrency: 'EGP',
      weekStartsOn: 6, // Saturday
      timezone: 'Africa/Cairo',
    });
    expect(prefs.locale).toBe('ar');
    expect(prefs.theme).toBe('DARK');
    expect(prefs.defaultCurrency).toBe('EGP');
    expect(prefs.weekStartsOn).toBe(6);
    expect(prefs.timezone).toBe('Africa/Cairo');
  });

  it('rejects unsupported locales, themes, or week start values', () => {
    expect(() =>
      updateUserPreferencesSchema.parse({ locale: 'fr' as any })
    ).toThrow();
    expect(() =>
      updateUserPreferencesSchema.parse({ theme: 'NEON' as any })
    ).toThrow();
    expect(() =>
      updateUserPreferencesSchema.parse({ weekStartsOn: 3 as any })
    ).toThrow();
    expect(() =>
      updateUserPreferencesSchema.parse({ defaultCurrency: 'EUR' as any })
    ).toThrow();
  });
});
