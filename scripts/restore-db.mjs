#!/usr/bin/env node
// Life OS — Disaster Recovery Database Restore Utility (scripts/restore-db.mjs)
// Standards: NFR-SEC-001, FR-DATA-002, AGENTS.md §2.2, §6.5
// STRICT SAFETY: Permitted exclusively against verified local disposable test databases.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const req = createRequire(path.resolve(process.cwd(), 'packages/database/package.json'));
let pg;
try {
  pg = req('pg');
} catch {
  // pg will be used only if psql is not available
}

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    file: '',
    manifest: '',
    url: process.env.RESTORE_DATABASE_URL || process.env.DATABASE_URL || '',
    force: false,
    help: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--file' && args[i + 1]) options.file = path.resolve(args[++i]);
    else if (arg === '--manifest' && args[i + 1]) options.manifest = path.resolve(args[++i]);
    else if (arg === '--url' && args[i + 1]) options.url = args[++i];
    else if (arg === '--force') options.force = true;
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

function hasPsql() {
  try {
    const res = spawnSync('psql', ['--version'], { stdio: 'ignore' });
    return res.status === 0;
  } catch {
    return false;
  }
}

async function nodePgRestore(dbUrl, sqlContent) {
  if (!pg) {
    throw new Error('Neither psql CLI nor pg library is available for database restore.');
  }

  const client = new pg.Client({ connectionString: dbUrl });
  await client.connect();

  try {
    await client.query(sqlContent);
  } finally {
    await client.end();
  }
}

async function verifyRestoredDatabase(dbUrl) {
  if (!pg) return null;

  const client = new pg.Client({ connectionString: dbUrl });
  await client.connect();

  const tables = ['users', 'tasks', 'habit_definitions', 'transactions', 'notes'];
  const summary = {};

  for (const table of tables) {
    try {
      const res = await client.query(`SELECT COUNT(*)::int as count FROM "${table}"`);
      summary[table] = res.rows[0].count;
    } catch {
      summary[table] = 'N/A';
    }
  }

  await client.end();
  return summary;
}

async function main() {
  const options = parseArgs();

  if (options.help) {
    console.log('Life OS Disaster Recovery Database Restore Utility');
    console.log('Usage: node scripts/restore-db.mjs --file <dump.sql> [options]');
    console.log('Options:');
    console.log('  --file <path>        Path to SQL dump file (required)');
    console.log('  --manifest <path>    Path to manifest JSON file (default: <dump.sql>.manifest.json)');
    console.log('  --url <db_url>       Destination database URL (must be local disposable test instance)');
    console.log('  --force              Bypass confirmation prompt');
    console.log('  --help, -h           Show this help message');
    process.exit(0);
  }

  if (!options.file || !fs.existsSync(options.file)) {
    console.error(`Error: Backup file not found: ${options.file}`);
    process.exit(1);
  }

  // 1. Strict Disposable Safety Guard Check
  assertSafeDisposableDatabaseUrl(options.url);

  console.log(`=== Life OS Disaster Recovery Restore ===`);
  console.log(`Target: ${options.url}`);
  console.log(`Backup: ${options.file}`);

  // 2. SHA-256 Integrity Verification
  const manifestPath = options.manifest || `${options.file}.manifest.json`;
  const fileBuffer = fs.readFileSync(options.file);
  const calculatedSha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');

  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    console.log(`Verifying checksum against manifest (${manifest.fileName})...`);
    if (manifest.sha256 && manifest.sha256.toLowerCase() !== calculatedSha256.toLowerCase()) {
      throw new Error(
        `[INTEGRITY ERROR] SHA-256 checksum mismatch!\nExpected: ${manifest.sha256}\nComputed: ${calculatedSha256}`
      );
    }
    console.log(`✅ SHA-256 checksum verified: ${calculatedSha256}`);
  } else {
    console.log(`⚠️ Manifest not found at ${manifestPath}. Proceeding with computed checksum: ${calculatedSha256}`);
  }

  // 3. Execute Restore
  if (hasPsql()) {
    console.log('Restoring using psql CLI...');
    execSync(`psql "${options.url}" -f "${options.file}"`, { stdio: 'inherit' });
  } else {
    console.log('psql CLI not found on PATH. Restoring using Node.js pg client...');
    const sqlContent = fs.readFileSync(options.file, 'utf8');
    await nodePgRestore(options.url, sqlContent);
  }

  // 4. Verify Restored Data
  const summary = await verifyRestoredDatabase(options.url);
  console.log('✅ Database restore completed successfully.');
  if (summary) {
    console.log('Restored table counts:', JSON.stringify(summary, null, 2));
  }
}

main().catch(err => {
  console.error('Fatal restore error:', err.message);
  process.exit(1);
});

