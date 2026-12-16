import { describe, it, expect } from 'vitest';
import { isolateBidiRuns } from '../../src/lib/i18n/bidi';
import { resolveTranslation } from '../../src/lib/i18n/plural';

const LRI = '\u2066';
const PDI = '\u2069';

describe('bidi isolation for Arabic strings', () => {
  it('keeps a Latin product name in one left-to-right run', () => {
    expect(isolateBidiRuns('لـ Life OS')).toBe(`لـ ${LRI}Life OS${PDI}`);
  });

  it('keeps a number and its percent sign together', () => {
    expect(isolateBidiRuns('خصوصية 100%.')).toBe(`خصوصية ${LRI}100%${PDI}.`);
  });

  it('keeps an amount, its sign and its symbol together', () => {
    expect(isolateBidiRuns('-120.00 $')).toBe(`${LRI}-120.00 $${PDI}`);
  });

  it('leaves a sentence-final full stop outside the run', () => {
    expect(isolateBidiRuns('حمّل Life OS.')).toBe(`حمّل ${LRI}Life OS${PDI}.`);
  });

  it('leaves Arabic-only strings untouched', () => {
    const plain = 'التقدم اليومي';
    expect(isolateBidiRuns(plain)).toBe(plain);
  });

  it('applies to every Arabic translation, not one string at a time', () => {
    const notice = resolveTranslation('ar', 'download.upgradeNotice');
    expect(notice).toContain(`${LRI}Life OS${PDI}`);
    expect(resolveTranslation('en', 'download.upgradeNotice')).not.toContain(LRI);
  });
});
