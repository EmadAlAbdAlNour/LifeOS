#!/usr/bin/env node
// Life OS — 16 KB page alignment check for a published APK
//
// Google requires every uncompressed native library in an APK to start at a
// 16 KB boundary, because Android on a 16 KB-page device maps the library
// straight out of the APK. A library that is not aligned is refused at load,
// and the app dies at launch with no JS and nothing on screen.
//
// This reads the zip's own structures rather than trusting a tool's summary:
// for every lib/**/*.so entry it computes where the file's bytes actually
// begin and asserts that offset is a multiple of 16384.

import fs from 'node:fs';

const PAGE = 16384;

function findEndOfCentralDirectory(buffer) {
  for (let i = buffer.length - 22; i >= 0 && i > buffer.length - 22 - 65536; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) return i;
  }
  throw new Error('not a zip: end of central directory not found');
}

function main() {
  const apkPath = process.argv[2];
  if (!apkPath || !fs.existsSync(apkPath)) {
    console.error(`usage: node scripts/verify-apk-alignment.mjs <apk>`);
    process.exit(2);
  }

  const buffer = fs.readFileSync(apkPath);
  const eocd = findEndOfCentralDirectory(buffer);
  const entryCount = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);

  const libraries = [];
  for (let i = 0; i < entryCount; i++) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error('corrupt central directory');
    const method = buffer.readUInt16LE(offset + 10);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);

    if (name.startsWith('lib/') && name.endsWith('.so')) {
      const localNameLength = buffer.readUInt16LE(localOffset + 26);
      const localExtraLength = buffer.readUInt16LE(localOffset + 28);
      const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
      libraries.push({ name, method, dataOffset, aligned: dataOffset % PAGE === 0 });
    }

    offset += 46 + nameLength + extraLength + commentLength;
  }

  const misaligned = libraries.filter((entry) => !entry.aligned);
  const compressed = libraries.filter((entry) => entry.method !== 0);

  console.log(`APK:        ${apkPath}`);
  console.log(`Libraries:  ${libraries.length}`);
  console.log(`Unaligned:  ${misaligned.length}`);
  for (const entry of libraries.slice(0, 5)) {
    console.log(`  ${entry.aligned ? 'OK  ' : 'BAD '} ${entry.name} @ ${entry.dataOffset}`);
  }
  if (compressed.length) {
    console.log(`Compressed libraries (must be stored, not deflated): ${compressed.length}`);
  }

  if (!libraries.length) {
    console.error('FAIL: no native libraries found - this is not the APK we expected');
    process.exit(1);
  }
  if (misaligned.length || compressed.length) {
    console.error(`FAIL: ${misaligned.length} of ${libraries.length} libraries are not 16 KB aligned`);
    process.exit(1);
  }
  console.log('PASS: every native library starts on a 16 KB boundary');
}

main();
