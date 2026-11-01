#!/usr/bin/env node
// Life OS — Release Publishing Script (GitHub Actions / Manual Release)
// Standards: NFR-SEC-001, FR-DATA-002, deterministic release management

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { put, del, list } from '@vercel/blob';

const RELEASES_MANIFEST_PATH = 'releases/releases.json';
const DEFAULT_RETENTION_COUNT = 3;

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    apkPath: '',
    version: '',
    buildNumber: 1,
    commitSha: '',
    commitMessage: '',
    releaseNotes: '',
    expectedSha256: '',
    dryRun: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--apk-path' && args[i + 1]) options.apkPath = args[++i];
    else if (arg === '--version' && args[i + 1]) options.version = args[++i];
    else if (arg === '--build-number' && args[i + 1]) options.buildNumber = parseInt(args[++i], 10);
    else if (arg === '--commit-sha' && args[i + 1]) options.commitSha = args[++i];
    else if (arg === '--commit-message' && args[i + 1]) options.commitMessage = args[++i];
    else if (arg === '--release-notes' && args[i + 1]) options.releaseNotes = args[++i];
    else if (arg === '--expected-sha256' && args[i + 1]) options.expectedSha256 = args[++i].toLowerCase();
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
  }

  return options;
}

async function main() {
  console.log('--- Life OS Release Publisher ---');

  const options = parseArgs();

  if (options.help) {
    console.log('Usage: node scripts/publish-release.mjs [options]');
    console.log('Options:');
    console.log('  --apk-path <path>         Path to built APK');
    console.log('  --version <semver>        Release version (e.g. 0.1.0)');
    console.log('  --build-number <num>      Build run number');
    console.log('  --commit-sha <sha>        Full or short commit SHA');
    console.log('  --commit-message <msg>    Commit message for release notes');
    console.log('  --release-notes <notes>   Custom release notes');
    console.log('  --expected-sha256 <hash>  Expected SHA-256 for verification');
    console.log('  --dry-run                 Simulate validation and packaging without network calls');
    console.log('  --help, -h                Show this help message');
    process.exit(0);
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN;

  if (!token && !options.dryRun) {
    console.error('❌ FATAL: BLOB_READ_WRITE_TOKEN secret is not set.');
    console.error('Please configure BLOB_READ_WRITE_TOKEN in GitHub Repository Secrets:');
    console.error('1. Get token from: Vercel Dashboard > Storage > lifeos-blob > Settings / Quickstart.');
    console.error('2. Add to: GitHub > Settings > Secrets and variables > Actions > BLOB_READ_WRITE_TOKEN.');
    process.exit(1);
  }

  if (!options.apkPath || !fs.existsSync(options.apkPath)) {
    console.error(`❌ FATAL: APK file not found at: ${options.apkPath}`);
    process.exit(1);
  }

  const cleanVersion = (options.version || '0.1.0').replace(/^v/, '');
  const commitSha = options.commitSha || process.env.GITHUB_SHA || 'unknown';
  const shortSha = commitSha.slice(0, 7);
  const buildNumber = options.buildNumber || parseInt(process.env.GITHUB_RUN_NUMBER || '1', 10);
  const commitMessage = options.commitMessage || 'Automated Life OS Android Release';

  console.log(`Version:       ${cleanVersion}`);
  console.log(`Build Number:  ${buildNumber}`);
  console.log(`Commit SHA:    ${shortSha}`);
  console.log(`Source APK:    ${options.apkPath}`);

  // Read APK buffer and calculate checksum
  const apkBuffer = fs.readFileSync(options.apkPath);
  const actualSha256 = crypto.createHash('sha256').update(apkBuffer).digest('hex').toLowerCase();
  const sizeBytes = apkBuffer.byteLength;

  console.log(`File Size:     ${sizeBytes} bytes (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB)`);
  console.log(`SHA-256:       ${actualSha256}`);

  // Verify checksum if expected hash was provided
  if (options.expectedSha256) {
    if (actualSha256 !== options.expectedSha256) {
      console.error(`❌ FATAL: Checksum mismatch! Expected ${options.expectedSha256}, got ${actualSha256}`);
      process.exit(1);
    }
    console.log('✅ Checksum matches expected value.');
  }

  const fileName = `lifeos-v${cleanVersion}-b${buildNumber}-${shortSha}.apk`;
  const apkPathname = `releases/${fileName}`;

  console.log(`Target Name:   ${fileName}`);

  if (options.dryRun) {
    console.log('--- DRY RUN MODE ---');
    console.log(`Would upload APK to Vercel Blob pathname: ${apkPathname}`);
    console.log(`Simulated download URL: https://dummy.public.blob.vercel-storage.com/${apkPathname}`);
    console.log(`Simulated releases.json update with metadata:`);
    console.log(JSON.stringify({
      version: cleanVersion,
      buildNumber,
      commitSha: shortSha,
      fileName,
      sizeBytes,
      sha256: actualSha256,
      minAndroidSdk: 26,
      targetAndroidSdk: 36,
    }, null, 2));
    console.log('✅ Dry-run validation completed successfully.');
    process.exit(0);
  }

  console.log(`Uploading APK to Vercel Blob...`);

  // 1. Upload APK to Vercel Blob
  const apkBlob = await put(apkPathname, apkBuffer, {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/vnd.android.package-archive',
    token,
  });

  console.log(`✅ Upload successful!`);
  console.log(`Public URL:    ${apkBlob.url}`);

  // 2. Verify accessibility
  console.log(`Verifying HTTP 200 accessibility on download URL...`);
  const verifyRes = await fetch(apkBlob.url, { method: 'HEAD' });
  if (!verifyRes.ok) {
    console.error(`❌ FATAL: Verification failed! Download URL returned HTTP ${verifyRes.status}`);
    process.exit(1);
  }
  console.log(`✅ Download URL verified accessible (HTTP ${verifyRes.status})`);

  // 3. Update releases.json manifest
  console.log(`Updating ${RELEASES_MANIFEST_PATH}...`);
  let manifest = { latest: null, releases: [], updatedAt: new Date().toISOString() };

  try {
    const { blobs } = await list({ prefix: RELEASES_MANIFEST_PATH, limit: 1, token });
    const existing = blobs.find((b) => b.pathname === RELEASES_MANIFEST_PATH);
    if (existing) {
      const res = await fetch(existing.url, { cache: 'no-store' });
      if (res.ok) {
        manifest = await res.json();
      }
    }
  } catch (err) {
    console.warn(`Warning reading existing manifest (creating fresh): ${err.message}`);
  }

  const releaseNotes = options.releaseNotes
    ? options.releaseNotes.split('\n').filter(Boolean)
    : ['Official production build for Life OS Android.'];

  const metadata = {
    version: cleanVersion,
    buildNumber,
    commitSha: shortSha,
    commitMessage,
    fileName,
    downloadUrl: apkBlob.url,
    sha256: actualSha256,
    sizeBytes,
    uploadedAt: new Date().toISOString(),
    minAndroidSdk: 26,
    targetAndroidSdk: 36,
    releaseNotes,
  };

  // Filter existing version/build if re-publishing
  const filtered = (manifest.releases || []).filter(
    (r) => !(r.version === metadata.version && r.buildNumber === metadata.buildNumber)
  );

  manifest.releases = [metadata, ...filtered];
  manifest.latest = metadata;
  manifest.updatedAt = new Date().toISOString();

  // 4. Prune releases older than latest 3
  if (manifest.releases.length > DEFAULT_RETENTION_COUNT) {
    console.log(`Enforcing retention policy (keeping latest ${DEFAULT_RETENTION_COUNT})...`);
    const kept = manifest.releases.slice(0, DEFAULT_RETENTION_COUNT);
    const excess = manifest.releases.slice(DEFAULT_RETENTION_COUNT);
    const excessUrls = excess.map((r) => r.downloadUrl).filter(Boolean);

    if (excessUrls.length > 0) {
      console.log(`Deleting ${excessUrls.length} old release blobs:`);
      excessUrls.forEach((u) => console.log(` - ${u}`));
      try {
        await del(excessUrls, { token });
        console.log(`✅ Old release blobs pruned successfully.`);
      } catch (err) {
        console.warn(`Warning pruning old release blobs: ${err.message}`);
      }
    }
    manifest.releases = kept;
  }

  await put(RELEASES_MANIFEST_PATH, JSON.stringify(manifest, null, 2), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    token,
  });

  console.log(`✅ ${RELEASES_MANIFEST_PATH} updated successfully.`);
  console.log('--- Release Publishing Summary ---');
  console.log(`Release Version:   v${metadata.version}`);
  console.log(`Build Number:      ${metadata.buildNumber}`);
  console.log(`Commit:            ${metadata.commitSha} (${metadata.commitMessage})`);
  console.log(`File Name:         ${metadata.fileName}`);
  console.log(`Size:              ${(metadata.sizeBytes / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`SHA-256 Checksum:  ${metadata.sha256}`);
  console.log(`Download URL:      ${metadata.downloadUrl}`);
  console.log('-----------------------------------');
}

main().catch((err) => {
  console.error(`❌ Unexpected publishing error:`, err);
  process.exit(1);
});
