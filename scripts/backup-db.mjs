#!/usr/bin/env node
// Life OS — Production Database Backup Utility (scripts/backup-db.mjs)
// Standards: NFR-SEC-001, FR-DATA-002, AGENTS.md §2.2, §6.5
// Requirements: Full PostgreSQL schema/data backup via pg_dump + authenticated AES-256-GCM encryption

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync, spawnSync } from 'node:child_process';

const DEFAULT_BACKUP_DIR = path.resolve(process.cwd(), 'backups');
const DEFAULT_RETENTION = 7;
const PBKDF2_ITERATIONS = 100000;
const KEY_LEN = 32; // 256 bits

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || '',
    outDir: DEFAULT_BACKUP_DIR,
    retention: DEFAULT_RETENTION,
    encryptionKey: process.env.BACKUP_ENCRYPTION_KEY || '',
    allowPlaintext: false,
    help: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--url' && args[i + 1]) options.url = args[++i];
    else if (arg === '--out-dir' && args[i + 1]) options.outDir = path.resolve(args[++i]);
    else if (arg === '--retention' && args[i + 1]) options.retention = parseInt(args[++i], 10);
    else if (arg === '--encryption-key' && args[i + 1]) options.encryptionKey = args[++i];
    else if (arg === '--allow-plaintext') options.allowPlaintext = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
  }

  return options;
}

function findPgBinary(binaryName) {
  // Check standard Linux PostgreSQL paths first (prefer latest version e.g. 18 over default wrapper)
  if (process.platform === 'linux') {
    const linuxPaths = [
      `/usr/lib/postgresql/18/bin/${binaryName}`,
      `/usr/lib/postgresql/17/bin/${binaryName}`,
      `/usr/lib/postgresql/16/bin/${binaryName}`,
    ];
    for (const p of linuxPaths) {
      if (fs.existsSync(p)) return p;
    }
  }

  // Check standard Windows PostgreSQL paths (prefer latest version e.g. 18)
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

  // Fallback to PATH
  try {
    const res = spawnSync(binaryName, ['--version'], { stdio: 'ignore' });
    if (res.status === 0) return binaryName;
  } catch {}

  return null;
}

function sanitizeUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    u.password = '***';
    return u.toString();
  } catch {
    return '[REDACTED]';
  }
}

function getTimestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

/**
 * Encrypts a buffer using AES-256-GCM with a PBKDF2-derived key and random salt/IV.
 * File format: [16 bytes salt][12 bytes IV][16 bytes GCM Auth Tag][Ciphertext]
 */
function encryptBuffer(buffer, passphrase) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(passphrase, salt, PBKDF2_ITERATIONS, KEY_LEN, 'sha512');

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const tag = cipher.getAuthTag();

  return Buffer.concat([salt, iv, tag, encrypted]);
}

function pruneBackups(dir, retention) {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir)
    .filter(f => f.endsWith('.sql') || f.endsWith('.sql.enc'))
    .map(f => ({
      name: f,
      path: path.join(dir, f),
      manifestPath: path.join(dir, `${f}.manifest.json`),
      time: fs.statSync(path.join(dir, f)).mtimeMs,
    }))
    .sort((a, b) => b.time - a.time);

  if (files.length > retention) {
    const toRemove = files.slice(retention);
    for (const f of toRemove) {
      console.log(`Pruning old backup snapshot: ${f.name}`);
      try { fs.unlinkSync(f.path); } catch {}
      try { if (fs.existsSync(f.manifestPath)) fs.unlinkSync(f.manifestPath); } catch {}
    }
  }
}

async function main() {
  const options = parseArgs();

  if (options.help) {
    console.log('Life OS Production Database Backup Utility');
    console.log('Usage: node scripts/backup-db.mjs [options]');
    console.log('Options:');
    console.log('  --url <db_url>           PostgreSQL connection URL (default: DIRECT_URL || DATABASE_URL)');
    console.log('  --out-dir <path>         Directory to save dumps (default: ./backups)');
    console.log('  --retention <num>        Keep the latest N backups (default: 7)');
    console.log('  --encryption-key <key>   Encryption passphrase (or BACKUP_ENCRYPTION_KEY env var)');
    console.log('  --allow-plaintext        Permit unencrypted dump (FORBIDDEN in production/CI)');
    console.log('  --help, -h               Show this help message');
    process.exit(0);
  }

  if (!options.url) {
    console.error('Error: Database connection URL is required (via --url, DIRECT_URL, or DATABASE_URL).');
    process.exit(1);
  }

  const pgDumpBin = findPgBinary('pg_dump');
  if (!pgDumpBin) {
    console.error('Fatal Error: pg_dump CLI utility was not found on PATH or standard install locations.');
    console.error('Full PostgreSQL schema and data backup requires pg_dump. Partial table exports are strictly prohibited.');
    process.exit(1);
  }

  if (!options.encryptionKey && !options.allowPlaintext) {
    console.error('Fatal Error: BACKUP_ENCRYPTION_KEY is required to create secure encrypted backups.');
    console.error('Plaintext database dumps are prohibited from persistent storage to protect user credentials.');
    console.error('To proceed with unencrypted backup in local disposable development only, specify --allow-plaintext.');
    process.exit(1);
  }

  fs.mkdirSync(options.outDir, { recursive: true });

  const timestamp = getTimestamp();
  const baseDumpName = `lifeos-backup-${timestamp}`;
  const tempPlainSqlPath = path.join(options.outDir, `${baseDumpName}.tmp.sql`);

  console.log(`=== Life OS Production Database Backup ===`);
  console.log(`Target: ${sanitizeUrl(options.url)}`);
  console.log(`Tool:   ${pgDumpBin}`);

  // 1. Execute pg_dump for complete schema (DDL, sequences, constraints, triggers) and table data
  console.log('Executing pg_dump for complete schema and relational data...');
  execSync(`${pgDumpBin} "${options.url}" --clean --if-exists --no-owner --no-privileges -F p -f "${tempPlainSqlPath}"`, {
    stdio: 'inherit',
  });

  const plainSize = fs.statSync(tempPlainSqlPath).size;
  if (plainSize === 0) {
    fs.unlinkSync(tempPlainSqlPath);
    throw new Error('pg_dump produced an empty file (0 bytes). Backup aborted.');
  }

  const plainContent = fs.readFileSync(tempPlainSqlPath);

  let finalFilePath;
  let isEncrypted = false;

  if (options.encryptionKey) {
    console.log('Encrypting complete PostgreSQL backup with AES-256-GCM...');
    const encryptedBuffer = encryptBuffer(plainContent, options.encryptionKey);
    finalFilePath = path.join(options.outDir, `${baseDumpName}.sql.enc`);
    fs.writeFileSync(finalFilePath, encryptedBuffer);
    isEncrypted = true;

    // Immediately wipe plaintext temporary file
    fs.unlinkSync(tempPlainSqlPath);
  } else {
    finalFilePath = path.join(options.outDir, `${baseDumpName}.sql`);
    fs.renameSync(tempPlainSqlPath, finalFilePath);
    console.log('⚠️ WARNING: Backup saved as UNENCRYPTED plaintext per --allow-plaintext flag.');
  }

  const finalStat = fs.statSync(finalFilePath);
  const finalBuffer = fs.readFileSync(finalFilePath);
  const sha256 = crypto.createHash('sha256').update(finalBuffer).digest('hex');

  const manifest = {
    fileName: path.basename(finalFilePath),
    filePath: finalFilePath,
    timestamp: new Date().toISOString(),
    sha256,
    fileSizeBytes: finalStat.size,
    unencryptedSizeBytes: plainSize,
    isEncrypted,
    encryptionDetails: isEncrypted
      ? { algorithm: 'aes-256-gcm', kdf: 'pbkdf2-sha512', iterations: PBKDF2_ITERATIONS, keyLengthBits: 256 }
      : null,
    sourceHost: new URL(options.url).hostname,
    pgDumpVersion: execSync(`${pgDumpBin} --version`, { encoding: 'utf8' }).trim(),
  };

  const manifestPath = `${finalFilePath}.manifest.json`;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('✅ Full PostgreSQL Backup completed successfully:');
  console.log(`   Artifact: ${path.basename(finalFilePath)} (${finalStat.size} bytes)`);
  console.log(`   SHA-256:  ${sha256}`);
  console.log(`   Encrypted: ${isEncrypted ? 'YES (AES-256-GCM)' : 'NO'}`);
  console.log(`   Manifest: ${path.basename(manifestPath)}`);

  pruneBackups(options.outDir, options.retention);
}

main().catch(err => {
  console.error('Fatal backup error:', err.message);
  process.exit(1);
});
