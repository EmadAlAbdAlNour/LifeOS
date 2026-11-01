import { describe, it, expect } from 'vitest';
import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

describe('Database Backup & Disaster Recovery Scripts (CLN-11)', () => {
  const restoreScript = path.resolve(process.cwd(), 'scripts/restore-db.mjs');
  const backupScript = path.resolve(process.cwd(), 'scripts/backup-db.mjs');
  const tempDir = path.resolve(process.cwd(), 'backups/test-temp');

  it('backup script fails closed when no encryption key is provided and --allow-plaintext is not set', () => {
    expect(() => {
      execSync(`node "${backupScript}" --url "postgresql://postgres@localhost:5432/lifeos_test"`, {
        encoding: 'utf8',
        stdio: 'pipe',
      });
    }).toThrowError(/BACKUP_ENCRYPTION_KEY is required/);
  });

  it('restore script fails closed with safety guard violation when targeting remote hosts', () => {
    const dummyEnc = path.join(tempDir, 'dummy.sql.enc');
    fs.mkdirSync(tempDir, { recursive: true });
    fs.writeFileSync(dummyEnc, Buffer.alloc(100, 0));

    const remoteUrls = [
      'postgresql://user:pass@ep-cool-waterfall-123.eu-central-1.aws.neon.tech/neondb',
      'postgresql://user:pass@my-rds.us-east-1.rds.amazonaws.com:5432/lifeos_test',
      'postgresql://user:pass@192.168.1.100:5432/lifeos_test',
    ];

    for (const remoteUrl of remoteUrls) {
      expect(() => {
        execSync(`node "${restoreScript}" --file "${dummyEnc}" --url "${remoteUrl}"`, {
          encoding: 'utf8',
          stdio: 'pipe',
        });
      }).toThrowError(/SAFETY GUARD VIOLATION/);
    }

    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('restore script fails closed when database name does not contain test or disposable', () => {
    const dummyEnc = path.join(tempDir, 'dummy.sql.enc');
    fs.mkdirSync(tempDir, { recursive: true });
    fs.writeFileSync(dummyEnc, Buffer.alloc(100, 0));

    expect(() => {
      execSync(`node "${restoreScript}" --file "${dummyEnc}" --url "postgresql://postgres:pass@localhost:5432/lifeos_production"`, {
        encoding: 'utf8',
        stdio: 'pipe',
      });
    }).toThrowError(/SAFETY GUARD VIOLATION/);

    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('restore script fails closed when manifest SHA-256 does not match dump file', () => {
    const dummyEnc = path.join(tempDir, 'corrupted.sql.enc');
    const manifestPath = path.join(tempDir, 'corrupted.sql.enc.manifest.json');
    fs.mkdirSync(tempDir, { recursive: true });
    fs.writeFileSync(dummyEnc, Buffer.from('corrupted encrypted bytes'));
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        fileName: 'corrupted.sql.enc',
        sha256: '0000000000000000000000000000000000000000000000000000000000000000',
      })
    );

    expect(() => {
      execSync(`node "${restoreScript}" --file "${dummyEnc}" --manifest "${manifestPath}" --url "postgresql://postgres:pass@localhost:5432/lifeos_test"`, {
        encoding: 'utf8',
        stdio: 'pipe',
      });
    }).toThrowError(/INTEGRITY ERROR/);

    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('backup script displays help options correctly', () => {
    const output = execSync(`node "${backupScript}" --help`, { encoding: 'utf8' });
    expect(output).toContain('Life OS Production Database Backup Utility');
    expect(output).toContain('--url');
    expect(output).toContain('--encryption-key');
    expect(output).toContain('--allow-plaintext');
  });

  it('restore script displays help options correctly', () => {
    const output = execSync(`node "${restoreScript}" --help`, { encoding: 'utf8' });
    expect(output).toContain('Life OS Disaster Recovery Database Restore Utility');
    expect(output).toContain('--file');
    expect(output).toContain('--encryption-key');
  });
});
