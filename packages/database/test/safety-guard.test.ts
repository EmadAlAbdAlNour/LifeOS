import { describe, it, expect } from 'vitest';
import { assertSafeDisposableDatabaseUrl } from './integration/safety-guard';

describe('Database Safety Guard (AGENTS.md §2.2, §6.5)', () => {
  it('throws when DATABASE_URL is undefined or empty', () => {
    expect(() => assertSafeDisposableDatabaseUrl(undefined)).toThrowError(/DATABASE_URL is not set/);
    expect(() => assertSafeDisposableDatabaseUrl('')).toThrowError(/DATABASE_URL is not set/);
  });

  it('throws on malformed URL string', () => {
    expect(() => assertSafeDisposableDatabaseUrl('not-a-valid-url')).toThrowError(/Invalid DATABASE_URL format/);
  });

  it('fails closed on remote Neon production URLs', () => {
    const neonUrl = 'postgresql://neondb_owner:npg_secret@ep-cool-waterfall-12345.eu-central-1.aws.neon.tech/neondb?sslmode=require';
    expect(() => assertSafeDisposableDatabaseUrl(neonUrl)).toThrowError(/SAFETY GUARD VIOLATION/);
  });

  it('fails closed on pooled Neon connections', () => {
    const pooledUrl = 'postgresql://neondb_owner:npg_secret@ep-cool-waterfall-12345-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require';
    expect(() => assertSafeDisposableDatabaseUrl(pooledUrl)).toThrowError(/SAFETY GUARD VIOLATION/);
  });

  it('fails closed on AWS RDS or external cloud providers', () => {
    const rdsUrl = 'postgresql://admin:password@my-instance.c9xyz.us-east-1.rds.amazonaws.com:5432/lifeos_test';
    expect(() => assertSafeDisposableDatabaseUrl(rdsUrl)).toThrowError(/SAFETY GUARD VIOLATION/);
  });

  it('fails closed on non-loopback IP addresses', () => {
    const remoteIpUrl = 'postgresql://postgres:pass@192.168.1.50:5432/lifeos_test';
    expect(() => assertSafeDisposableDatabaseUrl(remoteIpUrl)).toThrowError(/Target host "192.168.1.50" is NOT an authorized local disposable test database/);
  });

  it('fails closed if database name does not contain test or disposable', () => {
    const prodNameUrl = 'postgresql://postgres:pass@localhost:5432/lifeos_production';
    expect(() => assertSafeDisposableDatabaseUrl(prodNameUrl)).toThrowError(/does not contain "test" or "disposable"/);
  });

  it('passes on valid local loopback test databases', () => {
    expect(assertSafeDisposableDatabaseUrl('postgresql://postgres:pass@localhost:5432/lifeos_test')).toBe(
      'postgresql://postgres:pass@localhost:5432/lifeos_test'
    );
    expect(assertSafeDisposableDatabaseUrl('postgresql://postgres:pass@127.0.0.1:5432/lifeos_test')).toBe(
      'postgresql://postgres:pass@127.0.0.1:5432/lifeos_test'
    );
    expect(assertSafeDisposableDatabaseUrl('postgresql://postgres:pass@localhost:5432/disposable_db')).toBe(
      'postgresql://postgres:pass@localhost:5432/disposable_db'
    );
  });
});

