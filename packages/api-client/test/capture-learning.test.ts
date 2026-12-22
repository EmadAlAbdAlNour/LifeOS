import { describe, expect, it } from 'vitest';
import {
  canLearnCapture,
  isLocallyConfidentCapture,
  normalizeCaptureKey,
  readLearnedCapture,
  rememberCapture,
} from '../src/capture-learning';
import type { CaptureLearningStore } from '../src/capture-learning';

class MemoryStore implements CaptureLearningStore {
  private values = new Map<string, string>();
  async getItem(key: string) { return this.values.get(key) ?? null; }
  async setItem(key: string, value: string) { this.values.set(key, value); }
}

describe('Smart Capture learned local memory', () => {
  it('normalizes Arabic digits, alef variants, whitespace, and case for repeat matching', () => {
    expect(normalizeCaptureKey('  ادفع ٥٠٠ جُنَيْه ', 'ar')).toBe(normalizeCaptureKey('ادفع 500 جنيه', 'ar'));
    expect(normalizeCaptureKey('Call   the Supplier', 'en')).toBe(normalizeCaptureKey('call the supplier', 'en'));
  });

  it('reuses an AI interpretation after the user confirms and saves it', async () => {
    const store = new MemoryStore();
    const action = { kind: 'task', title: 'Call the supplier', confidence: 0.97 };
    await rememberCapture(store, 'Call the supplier', 'en', [action]);
    await expect(readLearnedCapture<typeof action>(store, '  call THE supplier ', 'en')).resolves.toEqual([action]);
  });

  it('does not learn ambiguous interpretations or relative dates resolved to a past calendar day', () => {
    expect(canLearnCapture('Call the supplier', false, 1)).toBe(true);
    expect(canLearnCapture('Call the supplier tomorrow', false, 1)).toBe(false);
    expect(canLearnCapture('اتصل بالمورد بكرا', false, 1)).toBe(false);
    expect(canLearnCapture('Call the supplier', true, 1)).toBe(false);
    expect(canLearnCapture('Call the supplier', false, 0)).toBe(false);
  });

  it('does not route vague task text to local-only interpretation', () => {
    expect(isLocallyConfidentCapture('something about the supplier', { kind: 'task', title: 'something about the supplier', dueDate: null, dueTime: null, priority: 'P3_MEDIUM', amount: null, currency: null, habitType: null, description: null })).toBe(false);
  });
});
