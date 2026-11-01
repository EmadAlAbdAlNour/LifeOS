#!/usr/bin/env node
// Life OS — Disaster Recovery Database Restore Utility (scripts/restore-db.mjs)
// Standards: NFR-SEC-001, FR-DATA-002, AGENTS.md §2.2, §6.5
// STRICT SAFETY: Permitted exclusively against verified local disposable test databases.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const PBKDF2_ITERATIONS = 100000;
const KEY_LEN = 32;

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    file: '',
    manifest: '',
    url: process.env.RESTORE_DATABASE_URL || process.env.DATABASE_URL || '',
    encryptionKey: process.env.BACKUP_ENCRYPTION_KEY || '',
    help: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--file' && args[i + 1]) options.file = path.resolve(args[++i]);
    else if (arg === '--manifest' && args[i + 1]) options.manifest = path.resolve(args[++i]);
    else if (arg === '--url' && args[i + 1]) options.url = args[++i];
    else if (arg === '--encryption-key' && args[i + 1]) options.encryptionKey = args[++i];
    else if (arg === '--help' || arg === '-h') options.help = true;
  }

  return options;
}

function assertSafeDisposableDatabaseUrl(urlStr) {
  if (!urlStr) {
    throw new Error('[SAFETY GUARD VIOLATION] Destination database URL is not set. Restore aborted.');
  }

  let parsed;
  try {
    parsed = new URL(urlStr);
  } catch (err) {
    throw new Error(`[SAFETY GUARD VIOLATION] Invalid database URL format: ${urlStr} (${err.message})`);
  }

  const hostname = parsed.hostname.toLowerCase();
  const allowedHosts = new Set(['localhost', '127.0.0.1', '::1']);

  if (!allowedHosts.has(hostname)) {
    throw new Error(
      `[SAFETY GUARD VIOLATION] Target host "${hostname}" is NOT an authorized local disposable test database. Only localhost, 127.0.0.1, or ::1 are permitted. Restore aborted to protect remote environments.`
    );
  }

  if (
    hostname.includes('neon') ||
    urlStr.includes('neon.tech') ||
    urlStr.includes('-pooler') ||
    urlStr.includes('aws')
  ) {
    throw new Error(
      `[SAFETY GUARD VIOLATION] Remote managed or Neon databases are strictly prohibited for database restore drills.`
    );
  }

  const dbName = parsed.pathname.replace(/^\//, '').toLowerCase();
  if (!dbName.includes('test') && !dbName.includes('disposable')) {
    throw new Error(
      `[SAFETY GUARD VIOLATION] Destination database name "${dbName}" does not contain "test" or "disposable". Restore aborted.`
    );
  }

  return urlStr;
}

function findPgBinary(binaryName) {
  try {
    const res = spawnSync(binaryName, ['--version'], { stdio: 'ignore' });
    if (res.status === 0) return binaryName;
  } catch {}

  if (process.platform === 'linux') {
    const linuxPaths = [
      `/usr/lib/postgresql/18/bin/${binaryName}`,
      `/usr/lib/postgresql/17/bin/${binaryName}`,
      `/usr/lib/postgresql/16/bin/${binaryName}`,
      `/usr/bin/${binaryName}`,
    ];
    for (const p of linuxPaths) {
      if (fs.existsSync(p)) return p;
    }
  }

  if (process.platform === 'win32') {
    const defaultPaths = [
      `C:\\Program Files\\PostgreSQL\\18\\bin\\${binaryName}.exe`,
      `C:\\Program Files\\PostgreSQL\\17\\bin\\${binaryName}.exe`,
      `C:\\Program Files\\PostgreSQL\\16\\bin\\${binaryName}.exe`,
    ];
    for (const p of defaultPaths) {
      if (fs.existsSync(p)) return `"${p}"`;
    }
  }

  return null;
}

/**
 * Decrypts an AES-256-GCM encrypted backup buffer.
 * Expected structure: [16 bytes salt][12 bytes IV][16 bytes GCM Auth Tag][Ciphertext]
 */
function decryptBuffer(encryptedBuffer, passphrase) {
  if (encryptedBuffer.length < 44) {
    throw new Error('Encrypted file buffer is too small to contain valid GCM headers.');
  }

  const salt = encryptedBuffer.subarray(0, 16);
  const iv = encryptedBuffer.subarray(16, 28);
  const tag = encryptedBuffer.subarray(28, 44);
  const ciphertext = encryptedBuffer.subarray(44);

  const key = crypto.pbkdf2Sync(passphrase, salt, PBKDF2_ITERATIONS, KEY_LEN, 'sha512');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);

  try {
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch (err) {
    throw new Error(`[DECRYPTION FAILED] Authenticated decryption failed. Invalid passphrase or corrupted ciphertext (${err.message}).`);
  }
}

async function verifyRestoredDatabase(dbUrl) {
  try {
    const req = createRequire(path.resolve(process.cwd(), 'packages/database/package.json'));
    const pg = req('pg');
    const client = new pg.Client({ connectionString: dbUrl });
    await client.connect();

    const tablesRes = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);

    const summary = {};
    for (const r of tablesRes.rows) {
      try {
        const countRes = await client.query(`SELECT COUNT(*)::int as count FROM "${r.table_name}"`);
        summary[r.table_name] = countRes.rows[0].count;
      } catch {
        summary[r.table_name] = 'error';
      }
    }

    await client.end();
    return summary;
  } catch (err) {
    console.log(`Note on table verification: ${err.message}`);
    return null;
  }
}

async function main() {
  const options = parseArgs();

  if (options.help) {
    console.log('Life OS Disaster Recovery Database Restore Utility');
    console.log('Usage: node scripts/restore-db.mjs --file <dump> [options]');
    console.log('Options:');
    console.log('  --file <path>            Path to SQL or encrypted dump file (required)');
    console.log('  --manifest <path>        Path to manifest JSON file (default: <dump>.manifest.json)');
    console.log('  --url <db_url>           Destination database URL (must be local disposable test instance)');
    console.log('  --encryption-key <key>   Decryption passphrase (or BACKUP_ENCRYPTION_KEY env var)');
    console.log('  --help, -h               Show this help message');
    process.exit(0);
  }

  if (!options.file || !fs.existsSync(options.file)) {
    console.error(`Error: Backup file not found: ${options.file}`);
    process.exit(1);
  }

  // 1. Strict Disposable Safety Guard Check
  assertSafeDisposableDatabaseUrl(options.url);

  console.log(`=== Life OS Disaster Recovery Restore Drill ===`);
  console.log(`Target: ${options.url}`);
  console.log(`Backup: ${options.file}`);

  // 2. SHA-256 Integrity Verification
  const manifestPath = options.manifest || `${options.file}.manifest.json`;
  const fileBuffer = fs.readFileSync(options.file);
  const calculatedSha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');

  let isEncrypted = options.file.endsWith('.enc');

  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    console.log(`Verifying checksum against manifest (${manifest.fileName})...`);
    if (manifest.sha256 && manifest.sha256.toLowerCase() !== calculatedSha256.toLowerCase()) {
      throw new Error(
        `[INTEGRITY ERROR] SHA-256 checksum mismatch!\nExpected: ${manifest.sha256}\nComputed: ${calculatedSha256}`
      );
    }
    console.log(`✅ SHA-256 checksum verified: ${calculatedSha256}`);
    if (manifest.isEncrypted !== undefined) {
      isEncrypted = manifest.isEncrypted;
    }
  } else {
    console.log(`⚠️ Manifest not found. Proceeding with computed checksum: ${calculatedSha256}`);
  }

  // 3. Decrypt if file is encrypted
  let sqlContentBuffer;
  if (isEncrypted) {
    if (!options.encryptionKey) {
      throw new Error('Fatal Error: File is encrypted. Please provide BACKUP_ENCRYPTION_KEY or --encryption-key to decrypt.');
    }
    console.log('Decrypting backup with AES-256-GCM authentication...');
    sqlContentBuffer = decryptBuffer(fileBuffer, options.encryptionKey);
    console.log(`✅ Successfully authenticated and decrypted backup (${sqlContentBuffer.length} bytes unencrypted)`);
  } else {
    sqlContentBuffer = fileBuffer;
  }

  // Write temporary plaintext SQL file for psql execution
  const tempRestoreSqlPath = path.resolve(process.cwd(), `restore-temp-${Date.now()}.sql`);
  fs.writeFileSync(tempRestoreSqlPath, sqlContentBuffer);

  const psqlBin = findPgBinary('psql');
  if (!psqlBin) {
    fs.unlinkSync(tempRestoreSqlPath);
    throw new Error('Fatal Error: psql CLI utility was not found. Complete schema restoration requires psql.');
  }

  try {
    console.log(`Executing full restoration via ${psqlBin}...`);
    execSync(`${psqlBin} "${options.url}" -f "${tempRestoreSqlPath}"`, { stdio: 'inherit' });
  } finally {
    // Strictly erase temporary plaintext SQL file
    if (fs.existsSync(tempRestoreSqlPath)) {
      fs.unlinkSync(tempRestoreSqlPath);
    }
  }

  // 4. Verify Restored Data in Destination
  console.log('Verifying destination database schema and record counts...');
  const summary = await verifyRestoredDatabase(options.url);
  console.log('✅ Disaster recovery restore drill completed successfully.');
  if (summary) {
    console.log('Restored table inventory:', JSON.stringify(summary, null, 2));
  }
}

main().catch(err => {
  console.error('Fatal restore drill error:', err.message);
  process.exit(1);
});
