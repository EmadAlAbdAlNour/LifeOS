#!/usr/bin/env node
// Life OS — remove the unconfigured FirebaseInitProvider from the merged manifest
//
// firebase-common arrives transitively with expo-notifications, so Android
// instantiates com.google.firebase.provider.FirebaseInitProvider in
// Application.onCreate - before any activity and before React - and this repo
// has no google-services.json, so the provider has no configuration to
// initialize with. Push notifications cannot work without that configuration
// either, so removing the provider takes nothing away and takes the last piece
// of unconfigured third-party code out of the pre-React path.
//
// Usage: node scripts/remove-firebase-init-provider.mjs <path to AndroidManifest.xml>

import fs from 'node:fs';

const path = process.argv[2];
if (!path || !fs.existsSync(path)) {
  console.error(`usage: node scripts/remove-firebase-init-provider.mjs <AndroidManifest.xml>`);
  process.exit(2);
}

const src = fs.readFileSync(path, 'utf8');

if (src.includes('FirebaseInitProvider')) {
  console.log('FirebaseInitProvider removal already present');
  process.exit(0);
}

if (!src.includes('xmlns:tools')) {
  console.error('manifest has no tools namespace; cannot inject a removal');
  process.exit(1);
}

const entry = [
  '    <provider',
  '      android:name="com.google.firebase.provider.FirebaseInitProvider"',
  '      android:authorities="${applicationId}.firebaseinitprovider"',
  '      tools:node="remove" />',
  '',
].join('\n');

const updated = src.replace('</application>', entry + '  </application>');
if (updated === src) {
  console.error('no </application> in the manifest');
  process.exit(1);
}

fs.writeFileSync(path, updated);
console.log('injected FirebaseInitProvider removal into', path);
