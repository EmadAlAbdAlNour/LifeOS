import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { hashCaptureContributor, hashCapturePattern } from '../src/lib/capture/learning';

describe('shared Smart Capture learning fingerprints', () => {
  it('normalizes variable numeric values so phrase shapes can be reused', () => {
    expect(hashCapturePattern('حطلي ٢٠٠ جنيه مواصلات', 'ar'))
      .toBe(hashCapturePattern('حطلي ٣٥٠ جنيه مواصلات', 'ar'));
    expect(hashCapturePattern('remind me at 09:30 to call', 'en'))
      .toBe(hashCapturePattern('remind me at 17:45 to call', 'en'));
  });

  it('keeps locale and phrase wording in the fingerprint', () => {
    expect(hashCapturePattern('pay 200 EGP for transport', 'en'))
      .not.toBe(hashCapturePattern('pay 200 EGP for transport', 'ar'));
    expect(hashCapturePattern('pay 200 EGP for transport', 'en'))
      .not.toBe(hashCapturePattern('receive 200 EGP for transport', 'en'));
  });

  it('never returns raw text and uses stable keyed contributor fingerprints', () => {
    const raw = 'private reminder to call a named person tomorrow';
    const pattern = hashCapturePattern(raw, 'en');
    expect(pattern).not.toContain('private');
    expect(pattern).not.toContain('named');
    expect(pattern).toMatch(/^[a-f0-9]{64}$/);
    expect(hashCaptureContributor('account-123')).toBe(hashCaptureContributor('account-123'));
    expect(hashCaptureContributor('account-123')).not.toBe(hashCaptureContributor('account-456'));
  });
});
