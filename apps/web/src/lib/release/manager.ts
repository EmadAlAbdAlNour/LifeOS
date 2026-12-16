// Life OS — Vercel Blob Release Distribution Manager
// Standards: NFR-SEC-001, FR-DATA-002, deterministic release management

import { put, del, list } from '@vercel/blob';
import { createHash } from 'node:crypto';
import type {
  ReleaseMetadata,
  ReleasesManifest,
  UploadReleaseInput,
} from './types';

const RELEASES_MANIFEST_PATH = 'releases/releases.json';
const DEFAULT_RETENTION_COUNT = 3;

/**
 * Returns deterministic APK filename: lifeos-v{version}-b{build}-{sha}.apk
 */
export function formatReleaseFileName(version: string, buildNumber: number, commitSha: string): string {
  const cleanVersion = version.replace(/^v/, '');
  const shortSha = commitSha.trim().slice(0, 7);
  return `lifeos-v${cleanVersion}-b${buildNumber}-${shortSha}.apk`;
}

/**
 * Resolves the Vercel Blob token from explicit argument or environment.
 */
function getBlobToken(token?: string): string {
  const resolved = token || process.env.BLOB_READ_WRITE_TOKEN;
  if (!resolved) {
    throw new Error(
      'BLOB_READ_WRITE_TOKEN is not configured. Please add BLOB_READ_WRITE_TOKEN to your environment or GitHub Secrets.'
    );
  }
  return resolved;
}

/**
 * Fetches the current releases manifest from Vercel Blob.
 * If no releases exist yet, returns an empty manifest.
 */
export async function getReleasesManifest(token?: string): Promise<ReleasesManifest> {
  const resolvedToken = token || process.env.BLOB_READ_WRITE_TOKEN;

  // 1. If a token is provided or configured, query via @vercel/blob list()
  if (resolvedToken) {
    try {
      const { blobs } = await list({
        prefix: RELEASES_MANIFEST_PATH,
        limit: 1,
        token: resolvedToken,
      });

      const manifestBlob = blobs.find((b) => b.pathname === RELEASES_MANIFEST_PATH);
      if (manifestBlob) {
        const response = await fetch(manifestBlob.url, { cache: 'no-store' });
        if (response.ok) {
          const data = (await response.json()) as Partial<ReleasesManifest>;
          return {
            latest: data.latest || null,
            releases: Array.isArray(data.releases) ? data.releases : [],
            updatedAt: data.updatedAt || new Date().toISOString(),
          };
        }
      }
    } catch {
      // Fall through to public URL check
    }
  }

  // 2. If token is not provided or list failed, check public blob base URL
  const publicBaseUrl = process.env.NEXT_PUBLIC_BLOB_BASE_URL || process.env.BLOB_BASE_URL;
  if (publicBaseUrl) {
    try {
      const trimmed = publicBaseUrl.replace(/\/+$/, '');
      const response = await fetch(`${trimmed}/${RELEASES_MANIFEST_PATH}`, { cache: 'no-store' });
      if (response.ok) {
        const data = (await response.json()) as Partial<ReleasesManifest>;
        return {
          latest: data.latest || null,
          releases: Array.isArray(data.releases) ? data.releases : [],
          updatedAt: data.updatedAt || new Date().toISOString(),
        };
      }
    } catch {
      // Fall through to empty manifest
    }
  }

  // 3. Fallback to empty manifest
  return {
    latest: null,
    releases: [],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Retrieves the latest release metadata.
 */
export async function getLatestRelease(token?: string): Promise<ReleaseMetadata | null> {
  const manifest = await getReleasesManifest(token);
  return manifest.latest;
}

/**
 * Lists all active releases recorded in the manifest.
 */
export async function listReleases(token?: string): Promise<ReleaseMetadata[]> {
  const manifest = await getReleasesManifest(token);
  return manifest.releases;
}

/**
 * Uploads a native APK artifact to Vercel Blob and records it in releases.json.
 */
export async function uploadRelease(
  input: UploadReleaseInput,
  token?: string
): Promise<ReleaseMetadata> {
  const resolvedToken = getBlobToken(token);

  // Compute checksum and size
  let buffer: Buffer;
  if (Buffer.isBuffer(input.apkBuffer)) {
    buffer = input.apkBuffer;
  } else if (input.apkBuffer instanceof Uint8Array) {
    buffer = Buffer.from(input.apkBuffer);
  } else {
    // Blob
    const arrayBuffer = await (input.apkBuffer as Blob).arrayBuffer();
    buffer = Buffer.from(arrayBuffer);
  }

  const sha256 = input.sha256 || createHash('sha256').update(buffer).digest('hex');
  const sizeBytes = input.sizeBytes || buffer.byteLength;
  const fileName = formatReleaseFileName(input.version, input.buildNumber, input.commitSha);
  const apkPathname = `releases/${fileName}`;

  const cleanVersion = input.version.replace(/^v/, '');
  const shortSha = input.commitSha.trim().slice(0, 7);

  const notes = Array.isArray(input.releaseNotes)
    ? input.releaseNotes
    : [input.releaseNotes].filter(Boolean);

  // 1. Upload APK binary to Vercel Blob (Public access)
  const apkBlob = await put(apkPathname, buffer, {
    access: 'public',
    addRandomSuffix: false,
    contentType: 'application/vnd.android.package-archive',
    token: resolvedToken,
  });

  const metadata: ReleaseMetadata = {
    version: cleanVersion,
    buildNumber: input.buildNumber,
    commitSha: shortSha,
    commitMessage: input.commitMessage.trim(),
    fileName,
    downloadUrl: apkBlob.url,
    sha256,
    sizeBytes,
    uploadedAt: new Date().toISOString(),
    minAndroidSdk: input.minAndroidSdk || 26,
    targetAndroidSdk: input.targetAndroidSdk || 36,
    releaseNotes: notes,
  };

  // 2. Update releases.json
  const currentManifest = await getReleasesManifest(resolvedToken);
  
  // Filter out any existing release with same version and build
  const filteredReleases = currentManifest.releases.filter(
    (r) => !(r.version === metadata.version && r.buildNumber === metadata.buildNumber)
  );

  const updatedReleases = [metadata, ...filteredReleases];
  const updatedManifest: ReleasesManifest = {
    latest: metadata,
    releases: updatedReleases,
    updatedAt: new Date().toISOString(),
  };

  await put(RELEASES_MANIFEST_PATH, JSON.stringify(updatedManifest, null, 2), {
    access: 'public',
    addRandomSuffix: false,
    contentType: 'application/json',
    token: resolvedToken,
  });

  return metadata;
}

/**
 * Prunes historical releases beyond maxKeep (default 3), deleting older APKs from Blob.
 */
export async function pruneOldReleases(
  options: {
    maxKeep?: number;
    token?: string;
    dryRun?: boolean;
    manifestOverride?: ReleasesManifest;
  } = {}
): Promise<{ kept: number; deleted: string[] }> {
  const maxKeep = options.maxKeep ?? DEFAULT_RETENTION_COUNT;
  const resolvedToken = options.dryRun ? (options.token || process.env.BLOB_READ_WRITE_TOKEN) : getBlobToken(options.token);

  const manifest = options.manifestOverride || (await getReleasesManifest(resolvedToken));
  if (manifest.releases.length <= maxKeep) {
    return { kept: manifest.releases.length, deleted: [] };
  }

  const keptReleases = manifest.releases.slice(0, maxKeep);
  const excessReleases = manifest.releases.slice(maxKeep);
  const urlsToDelete = excessReleases.map((r) => r.downloadUrl);

  if (!options.dryRun && urlsToDelete.length > 0) {
    // Delete excess blobs
    await del(urlsToDelete, { token: resolvedToken });

    // Update manifest
    const updatedManifest: ReleasesManifest = {
      latest: keptReleases[0] || null,
      releases: keptReleases,
      updatedAt: new Date().toISOString(),
    };

    await put(RELEASES_MANIFEST_PATH, JSON.stringify(updatedManifest, null, 2), {
      access: 'public',
      addRandomSuffix: false,
      contentType: 'application/json',
      token: resolvedToken,
    });
  }

  return {
    kept: keptReleases.length,
    deleted: urlsToDelete,
  };
}
