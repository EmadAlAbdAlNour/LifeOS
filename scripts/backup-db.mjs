#!/usr/bin/env node
// Life OS — Deterministic Database Backup Utility (scripts/backup-db.mjs)
// Standards: NFR-SEC-001, FR-DATA-002, AGENTS.md §2.2, §6.5
// Supports: pg_dump CLI (when available) or pure-node pg streaming fallback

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
  // pg will be used only if pg_dump is not available
}

const DEFAULT_BACKUP_DIR = path.resolve(process.cwd(), 'backups');
const DEFAULT_RETENTION = 7;

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || '',
    outDir: DEFAULT_BACKUP_DIR,
    retention: DEFAULT_RETENTION,
    help: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--url' && args[i + 1]) options.url = args[++i];
    else if (arg === '--out-dir' && args[i + 1]) options.outDir = path.resolve(args[++i]);
    else if (arg === '--retention' && args[i + 1]) options.retention = parseInt(args[++i], 10);
    else if (arg === '--help' || arg === '-h') options.help = true;
  }

  return options;
}

function hasPgDump() {
  try {
    const res = spawnSync('pg_dump', ['--version'], { stdio: 'ignore' });
    return res.status === 0;
  } catch {
    return false;
  }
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

async function nodePgBackup(dbUrl, outputFile) {
  if (!pg) {
    throw new Error('Neither pg_dump CLI nor pg library is available for database backup.');
  }

  const client = new pg.Client({ connectionString: dbUrl });
  await client.connect();

  const tables = [
    'users',
    'user_preferences',
    'refresh_tokens',
    'projects',
    'goals',
    'tasks',
    'habit_definitions',
    'habit_records',
    'finance_categories',
    'transactions',
    'budgets',
    'savings_targets',
    'notes',
  ];

  const stream = fs.createWriteStream(outputFile, { encoding: 'utf8' });
  stream.write(`-- Life OS Database Backup (Node.js pg fallback)\n`);
  stream.write(`-- Created: ${new Date().toISOString()}\n\n`);
  stream.write(`BEGIN;\n\n`);

  const dumpedTables = [];

  for (const table of tables) {
    try {
      const res = await client.query(`SELECT * FROM "${table}"`);
      dumpedTables.push({ table, count: res.rows.length });

      if (res.rows.length > 0) {
        stream.write(`-- Table: ${table} (${res.rows.length} rows)\n`);
        for (const row of res.rows) {
          const cols = Object.keys(row).map(c => `"${c}"`).join(', ');
          const vals = Object.values(row).map(v => {
            if (v === null || v === undefined) return 'NULL';
            if (typeof v === 'number' || typeof v === 'bigint') return v.toString();
            if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
            if (v instanceof Date) return `'${v.toISOString()}'`;
            if (typeof v === 'object') return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
            return `'${String(v).replace(/'/g, "''")}'`;
          }).join(', ');

          stream.write(`INSERT INTO "${table}" (${cols}) VALUES (${vals}) ON CONFLICT DO NOTHING;\n`);
        }
        stream.write('\n');
      }
    } catch (err) {
      // Table might not exist yet if migrations haven't run
      stream.write(`-- Table: ${table} (skipped or not found: ${err.message})\n`);
    }
  }

  stream.write(`COMMIT;\n`);
  await new Promise(resolve => stream.end(resolve));
  await client.end();

  return dumpedTables;
}

function pruneBackups(dir, retention) {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir)
    .filter(f => f.endsWith('.sql'))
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
      console.log(`Pruning old backup: ${f.name}`);
      try { fs.unlinkSync(f.path); } catch {}
      try { if (fs.existsSync(f.manifestPath)) fs.unlinkSync(f.manifestPath); } catch {}
    }
  }
}

async function main() {
  const options = parseArgs();

  if (options.help) {
    console.log('Life OS Database Backup Utility');
    console.log('Usage: node scripts/backup-db.mjs [options]');
    console.log('Options:');
    console.log('  --url <db_url>       PostgreSQL connection URL (default: DIRECT_URL || DATABASE_URL)');
    console.log('  --out-dir <path>     Directory to save dumps (default: ./backups)');
    console.log('  --retention <num>    Keep the latest N backups (default: 7)');
    console.log('  --help, -h           Show this help message');
    process.exit(0);
  }

  if (!options.url) {
    console.error('Error: Database connection URL is required (via --url, DIRECT_URL, or DATABASE_URL).');
    process.exit(1);
  }

  fs.mkdirSync(options.outDir, { recursive: true });

  const timestamp = getTimestamp();
  const dumpFileName = `lifeos-backup-${timestamp}.sql`;
  const dumpFilePath = path.join(options.outDir, dumpFileName);
  const manifestFilePath = path.join(options.outDir, `${dumpFileName}.manifest.json`);

  console.log(`=== Life OS Database Backup ===`);
  console.log(`Target: ${sanitizeUrl(options.url)}`);
  console.log(`Output: ${dumpFilePath}`);

  let dumpedTables = [];
  const method = hasPgDump() ? 'pg_dump' : 'node_pg';

  if (method === 'pg_dump') {
    console.log('Using pg_dump CLI utility...');
    execSync(`pg_dump "${options.url}" --clean --if-exists --no-owner --no-privileges -F p -f "${dumpFilePath}"`, {
      stdio: 'inherit',
    });
  } else {
    console.log('pg_dump CLI not found on PATH. Falling back to Node.js pg client streaming...');
    dumpedTables = await nodePgBackup(options.url, dumpFilePath);
  }

  const stat = fs.statSync(dumpFilePath);
  const fileBuffer = fs.readFileSync(dumpFilePath);
  const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');

  const manifest = {
    fileName: dumpFileName,
    filePath: dumpFilePath,
    timestamp: new Date().toISOString(),
    sha256,
    fileSizeBytes: stat.size,
    method,
    sourceHost: new URL(options.url).hostname,
    tables: dumpedTables,
  };

  fs.writeFileSync(manifestFilePath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('✅ Backup completed successfully:');
  console.log(`   File: ${dumpFileName} (${stat.size} bytes)`);
  console.log(`   SHA-256: ${sha256}`);
  console.log(`   Manifest: ${path.basename(manifestFilePath)}`);

  pruneBackups(options.outDir, options.retention);
}

main().catch(err => {
  console.error('Fatal backup error:', err.message);
  process.exit(1);
});

