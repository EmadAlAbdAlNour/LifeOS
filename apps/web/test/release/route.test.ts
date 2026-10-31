import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET as latestReleaseHandler } from '../../src/app/api/release/latest/route';
import * as releaseManager from '../../src/lib/release/manager';
import type { ReleaseMetadata } from '../../src/lib/release/types';

describe('Release API Route Handler (GET /api/release/latest)', () => {
  const mockRelease: ReleaseMetadata = {
    version: '0.1.0',
    buildNumber: 15,
    commitSha: '8ae4bf3',
    commitMessage: 'Automated release publish',
    fileName: 'lifeos-v0.1.0-b15-8ae4bf3.apk',
    downloadUrl: 'https://0v7yogr9wx921qpo.public.blob.vercel-storage.com/releases/lifeos-v0.1.0-b15-8ae4bf3.apk',
    sha256: 'beca926d2a443ef900fbfb6817bc0b703124a2699fbea4cb5d402a8c55005814',
    sizeBytes: 137869607,
    uploadedAt: '2026-10-31T23:20:34.414Z',
    minAndroidSdk: 26,
    targetAndroidSdk: 36,
    releaseNotes: ['First verified Vercel Blob production release for Life OS Android.'],
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 404 when no release exists', async () => {
    vi.spyOn(releaseManager, 'getLatestRelease').mockResolvedValueOnce(null);

    const res = await latestReleaseHandler();
    expect(res.status).toBe(404);

    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.error.code).toBe('NOT_FOUND');
    expect(json.error.message).toBe('No release has been published yet.');
  });

  it('returns 200 with release metadata when release exists', async () => {
    vi.spyOn(releaseManager, 'getLatestRelease').mockResolvedValueOnce(mockRelease);

    const res = await latestReleaseHandler();
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.version).toBe('0.1.0');
    expect(json.data.buildNumber).toBe(15);
    expect(json.data.commitSha).toBe('8ae4bf3');
    expect(json.data.fileName).toBe('lifeos-v0.1.0-b15-8ae4bf3.apk');
    expect(json.data.downloadUrl).toBe(mockRelease.downloadUrl);
    expect(json.data.sha256).toBe(mockRelease.sha256);
    expect(json.data.sizeBytes).toBe(137869607);
    expect(json.data.minAndroidSdk).toBe(26);
    expect(json.data.targetAndroidSdk).toBe(36);
    expect(json.data.releaseNotes).toEqual([
      'First verified Vercel Blob production release for Life OS Android.',
    ]);
  });
});
