// Life OS — Release Metadata & Distribution Contracts
// Standards: NFR-SEC-001, FR-DATA-002, deterministic release pipeline

export interface ReleaseMetadata {
  version: string;
  buildNumber: number;
  commitSha: string;
  commitMessage: string;
  fileName: string;
  downloadUrl: string;
  sha256: string;
  sizeBytes: number;
  uploadedAt: string;
  minAndroidSdk: number;
  targetAndroidSdk: number;
  releaseNotes: string[];
}

export interface ReleasesManifest {
  latest: ReleaseMetadata | null;
  releases: ReleaseMetadata[];
  updatedAt: string;
}

export interface UploadReleaseInput {
  apkBuffer: Buffer | Blob | Uint8Array;
  version: string;
  buildNumber: number;
  commitSha: string;
  commitMessage: string;
  releaseNotes: string[] | string;
  minAndroidSdk?: number;
  targetAndroidSdk?: number;
  sha256?: string;
  sizeBytes?: number;
}
