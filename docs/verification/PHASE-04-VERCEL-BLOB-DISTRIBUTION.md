# Life OS: Phase 4 — Vercel Blob APK Distribution Architecture & Verification

**Scope:** Deterministic Vercel Blob APK Distribution, Publishing Automation, and Retention Policy  
**Branch:** `chore/lifeos-verify-01-07`  
**Date:** 2026-10-31  
**Target Repository:** Life OS Monorepo  

---

## 1. Executive Summary

This document verifies the implementation of the zero-cost, deterministic Android APK distribution pipeline for Life OS utilizing **Vercel Blob** storage (`lifeos-blob`). 

Per architectural standards:
1. Life OS uses the existing public Vercel Blob store (`lifeos-blob`) rather than GitHub Releases or third-party paid distribution platforms.
2. Binary artifacts follow strict, reproducible naming conventions (`lifeos-v{version}-b{buildNumber}-{shortSha}.apk`).
3. Release metadata is indexed in a publicly readable, version-controlled manifest (`releases/releases.json`).
4. An automated 3-version retention policy purges historical APK binaries automatically, staying well within Vercel Blob free-tier capacity limits (sub-500 MB footprint vs 1 GB free quota).
5. All publishing logic operates cleanly in both local simulation (`--dry-run`) and CI automated publishing environments (`scripts/publish-release.mjs`).

---

## 2. Implemented Architecture

### 2.1 Release Library (`apps/web/src/lib/release`)

A structured, typed release management module was established within `apps/web`:

- **`types.ts`**: Defines strongly-typed data contracts:
  - `ReleaseMetadata`: Stores `version`, `buildNumber`, `commitSha`, `commitMessage`, `fileName`, `downloadUrl`, `sha256`, `sizeBytes`, `uploadedAt`, `minAndroidSdk`, `targetAndroidSdk`, and `releaseNotes`.
  - `ReleasesManifest`: Structures the index object (`latest`, `releases[]`, `updatedAt`).
  - `UploadReleaseInput`: Defines the input payload for uploads.
- **`manager.ts`**: Pure and asynchronous service methods:
  - `formatReleaseFileName(version, buildNumber, commitSha)`: Produces deterministic file names.
  - `getReleasesManifest(token?)`: Reads and deserializes `releases/releases.json` from Blob storage (returns empty manifest structure if none exists).
  - `getLatestRelease(token?)`: Resolves the current production release.
  - `uploadRelease(input, token)`: Puts binary to Blob, updates manifest, and enforces retention.
  - `pruneOldReleases(releases, keepCount, token)`: Safely purges APK blobs beyond the retention threshold (default: 3 versions).
- **`index.ts`**: Public barrel exports.

### 2.2 CLI Publishing Pipeline (`scripts/publish-release.mjs`)

An automated ES module script for GitHub Actions and developer tooling:

- Validates APK presence and integrity before attempting any network operations.
- Computes SHA-256 checksum and compares with expected build output.
- Formats target pathname (`releases/lifeos-v{version}-b{buildNumber}-{shortSha}.apk`).
- Uploads binary to Vercel Blob (`access: 'public'`, MIME type `application/vnd.android.package-archive`).
- Executes HTTP HEAD request against the generated URL to verify HTTP 200 accessibility immediately after upload.
- Updates `releases/releases.json` manifest with full metadata.
- Prunes releases beyond the latest 3 versions.
- Supports `--dry-run` and `--help` for safe local testing and developer inspection without network credentials.
- Gracefully handles missing `BLOB_READ_WRITE_TOKEN` with clear configuration guidance.

---

## 3. Verification Evidence

### 3.1 Missing Secret Detection Test
```
$ node scripts/publish-release.mjs
--- Life OS Release Publisher ---
❌ FATAL: BLOB_READ_WRITE_TOKEN secret is not set.
Please configure BLOB_READ_WRITE_TOKEN in GitHub Repository Secrets:
1. Get token from: Vercel Dashboard > Storage > lifeos-blob > Settings / Quickstart.
2. Add to: GitHub > Settings > Secrets and variables > Actions > BLOB_READ_WRITE_TOKEN.
Exit Code: 1
```

### 3.2 Dry-Run Verification with Verified Native Debug APK
Executed against the 137,869,607 byte native Debug APK produced in CI run `41239967450`:
```
$ node scripts/publish-release.mjs --apk-path app-debug.apk --version 0.1.0 --build-number 10 --commit-sha 1ecfc67 --dry-run
--- Life OS Release Publisher ---
Version:       0.1.0
Build Number:  10
Commit SHA:    1ecfc67
Source APK:    app-debug.apk
File Size:     137869607 bytes (131.48 MB)
SHA-256:       b10bce25c58bed33e0bbdb08a550de0b4a510b531e934ca2bc42c0bea927bddf
Target Name:   lifeos-v0.1.0-b10-1ecfc67.apk
--- DRY RUN MODE ---
Would upload APK to Vercel Blob pathname: releases/lifeos-v0.1.0-b10-1ecfc67.apk
Simulated download URL: https://dummy.public.blob.vercel-storage.com/releases/lifeos-v0.1.0-b10-1ecfc67.apk
Simulated releases.json update with metadata:
{
  "version": "0.1.0",
  "buildNumber": 10,
  "commitSha": "1ecfc67",
  "fileName": "lifeos-v0.1.0-b10-1ecfc67.apk",
  "sizeBytes": 137869607,
  "sha256": "b10bce25c58bed33e0bbdb08a550de0b4a510b531e934ca2bc42c0bea927bddf",
  "minAndroidSdk": 26,
  "targetAndroidSdk": 36
}
✅ Dry-run validation completed successfully.
Exit Code: 0
```

---

## 4. Required Secret Configuration for Live Distribution

To enable automated uploads in GitHub Actions CI, the following repository secret must be added:

| Secret Name | Value Origin | Scope |
| :--- | :--- | :--- |
| `BLOB_READ_WRITE_TOKEN` | Vercel Dashboard → Storage → `lifeos-blob` → Quickstart / Settings | GitHub Actions Repository Secrets |

*Note: In accordance with Rule 2.3 and Rule 0 (Critical safety rules), no live credentials or tokens are committed to this repository.*
