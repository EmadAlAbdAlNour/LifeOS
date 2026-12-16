#!/usr/bin/env node
// Life OS — Debug APK Publishing Script
//
// Uploads a debug APK beside the release APKs so it can be installed from a
// link, without touching releases/releases.json: a debug build is a diagnostic
// artifact, not a release, and it must never become "the latest version".

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { put } from '@vercel/blob';

function parseArgs() {
  const args = process.argv.slice(2);
  const options = { apkPath: '', label: 'debug' };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--apk-path') options.apkPath = args[++i];
    else if (args[i] === '--label') options.label = args[++i];
  }
  return options;
}

async function main() {
  const options = parseArgs();
  const token = process.env.BLOB_READ_WRITE_TOKEN;

  if (!token) {
    console.error('FATAL: BLOB_READ_WRITE_TOKEN is not set.');
    process.exit(1);
  }
  if (!options.apkPath || !fs.existsSync(options.apkPath)) {
    console.error(`FATAL: debug APK not found at ${options.apkPath || '(no path)'}`);
    process.exit(1);
  }

  const buffer = fs.readFileSync(options.apkPath);
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const fileName = `lifeos-${options.label}.apk`;

  console.log('--- Life OS Debug APK Publisher ---');
  console.log(`Source APK: ${options.apkPath}`);
  console.log(`File Size:  ${buffer.length} bytes`);
  console.log(`SHA-256:    ${sha256}`);

  const blob = await put(`releases/${fileName}`, buffer, {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/vnd.android.package-archive',
    token,
  });

  console.log(`Public URL: ${blob.url}`);
  console.log(`SHA-256:    ${sha256}`);
}

main().catch((error) => {
  console.error('FATAL:', error?.message || error);
  process.exit(1);
});
