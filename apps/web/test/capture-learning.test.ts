import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { deriveCaptureFeature, hashCaptureContributor, hashCaptureFeature, hashCapturePattern } from '../src/lib/capture/learning';
import { resolveCaptureLearningConsensus } from '../src/lib/capture/consensus';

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

  it('generalizes allow-listed Arabic and English paraphrase features only', () => {
    expect(hashCaptureFeature('ذكرني اتصل بأمي بكرا الساعة ٩', 'ar')).toBe(hashCaptureFeature('فكرني اعمل اتصال بالطبيب بكرا الساعة ١١', 'ar'));
    expect(hashCaptureFeature('remind me to call my mother tomorrow at 9', 'en')).toBe(hashCaptureFeature('please remind me to phone the dentist tomorrow at 11', 'en'));
    expect(deriveCaptureFeature('private message to a named person', 'en')).toBeNull();
    expect(hashCaptureFeature('remind me to call my mother tomorrow', 'en')).toMatch(/^[a-f0-9]{64}$/);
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

describe('shared Smart Capture consensus', () => {
  it('requires three independent confirmations for generalized templates', () => {
    expect(resolveCaptureLearningConsensus([{ actionKind: 'task' }, { actionKind: 'task' }], 3)).toMatchObject({ status: 'PENDING', confirmations: 2 });
    expect(resolveCaptureLearningConsensus([{ actionKind: 'task' }, { actionKind: 'task' }, { actionKind: 'task' }], 3)).toMatchObject({ status: 'ACTIVE', confirmations: 3 });
  });

  it('keeps an exact phrase pending until two different accounts agree', () => {
    expect(resolveCaptureLearningConsensus([{ actionKind: 'task' }])).toMatchObject({ status: 'PENDING', confirmations: 1 });
    expect(resolveCaptureLearningConsensus([{ actionKind: 'task' }, { actionKind: 'task' }])).toMatchObject({ status: 'ACTIVE', actionKinds: ['task'] });
  });

  it('suspends a pattern when two classifications independently reach quorum', () => {
    expect(resolveCaptureLearningConsensus([
      { actionKind: 'task' }, { actionKind: 'task' },
      { actionKind: 'note' }, { actionKind: 'note' },
    ])).toMatchObject({ status: 'REVIEW', actionKinds: ['note', 'task'] });
  });

  it('does not activate on a single conflicting vote', () => {
    expect(resolveCaptureLearningConsensus([
      { actionKind: 'task' }, { actionKind: 'note' },
    ])).toMatchObject({ status: 'PENDING', actionKinds: ['note', 'task'] });
  });
});
