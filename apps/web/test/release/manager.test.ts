import { describe, it, expect } from 'vitest';
import {
  formatReleaseFileName,
  getReleasesManifest,
  getLatestRelease,
  listReleases,
  pruneOldReleases,
} from '@/lib/release/manager';
import type { ReleaseMetadata } from '@/lib/release/types';

describe('Vercel Blob Release Manager', () => {
  it('formats deterministic release file names correctly', () => {
    const fileName = formatReleaseFileName('0.1.0', 42, 'c3b3534e1e16195c1f5eba6225c5e9acd31d55fd');
    expect(fileName).toBe('lifeos-v0.1.0-b42-c3b3534.apk');
  });

  it('strips leading v from version strings when formatting', () => {
    const fileName = formatReleaseFileName('v1.2.3', 1, 'abcdef123456');
    expect(fileName).toBe('lifeos-v1.2.3-b1-abcdef1.apk');
  });

  it('safely handles missing token by returning empty manifest without throwing', async () => {
    const manifest = await getReleasesManifest();
    expect(manifest).toBeDefined();
    expect(manifest.latest).toBeNull();
    expect(manifest.releases).toEqual([]);
    expect(manifest.updatedAt).toBeDefined();
  });

  it('returns null latest release when manifest is empty', async () => {
    const latest = await getLatestRelease();
    expect(latest).toBeNull();
  });

  it('returns empty list of releases when manifest is empty', async () => {
    const list = await listReleases();
    expect(list).toEqual([]);
  });

  it('correctly keeps only the latest N releases when pruning', async () => {
    const mockReleases: ReleaseMetadata[] = [
      {
        version: '0.3.0',
        buildNumber: 3,
        commitSha: 'sha3333',
        commitMessage: 'Release 3',
        fileName: 'lifeos-v0.3.0-b3-sha3333.apk',
        downloadUrl: 'https://blob.example.com/3.apk',
        sha256: 'hash3',
        sizeBytes: 1000,
        uploadedAt: '2026-10-31T20:00:00Z',
        minAndroidSdk: 26,
        targetAndroidSdk: 36,
        releaseNotes: [],
      },
      {
        version: '0.2.0',
        buildNumber: 2,
        commitSha: 'sha2222',
        commitMessage: 'Release 2',
        fileName: 'lifeos-v0.2.0-b2-sha2222.apk',
        downloadUrl: 'https://blob.example.com/2.apk',
        sha256: 'hash2',
        sizeBytes: 1000,
        uploadedAt: '2026-10-30T20:00:00Z',
        minAndroidSdk: 26,
        targetAndroidSdk: 36,
        releaseNotes: [],
      },
      {
        version: '0.1.0',
        buildNumber: 1,
        commitSha: 'sha1111',
        commitMessage: 'Release 1',
        fileName: 'lifeos-v0.1.0-b1-sha1111.apk',
        downloadUrl: 'https://blob.example.com/1.apk',
        sha256: 'hash1',
        sizeBytes: 1000,
        uploadedAt: '2026-10-29T20:00:00Z',
        minAndroidSdk: 26,
        targetAndroidSdk: 36,
        releaseNotes: [],
      },
      {
        version: '0.0.9',
        buildNumber: 0,
        commitSha: 'sha0000',
        commitMessage: 'Old Release',
        fileName: 'lifeos-v0.0.9-b0-sha0000.apk',
        downloadUrl: 'https://blob.example.com/0.apk',
        sha256: 'hash0',
        sizeBytes: 1000,
        uploadedAt: '2026-10-28T20:00:00Z',
        minAndroidSdk: 26,
        targetAndroidSdk: 36,
        releaseNotes: [],
      },
    ];

    // Pruning with maxKeep = 3 should keep the 3 newest items and mark 1 for deletion
    const manifestOverride = {
      latest: mockReleases[0],
      releases: mockReleases,
      updatedAt: new Date().toISOString(),
    };

    const result = await pruneOldReleases({
      maxKeep: 3,
      dryRun: true,
      manifestOverride,
    });

    expect(result.kept).toBe(3);
    expect(result.deleted).toEqual(['https://blob.example.com/0.apk']);
  });

  it('fetches manifest using public base URL when token is absent', async () => {
    const originalEnv = process.env.NEXT_PUBLIC_BLOB_BASE_URL;
    process.env.NEXT_PUBLIC_BLOB_BASE_URL = 'https://0v7yogr9wx921qpo.public.blob.vercel-storage.com';

    try {
      const manifest = await getReleasesManifest();
      expect(manifest.latest).toBeDefined();
      expect(manifest.latest?.version).toBe('0.1.0');
      expect(manifest.latest?.fileName).toContain('lifeos-v0.1.0');
    } finally {
      process.env.NEXT_PUBLIC_BLOB_BASE_URL = originalEnv;
    }
  });
});
