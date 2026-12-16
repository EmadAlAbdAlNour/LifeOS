import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET as healthHandler } from '../../src/app/api/health/route';
import { GET as versionHandler } from '../../src/app/api/version/route';
import { db } from '@lifeos/database';

vi.mock('@lifeos/database', () => ({
  db: {
    $queryRaw: vi.fn(),
  },
}));

describe('API Health and Version Route Handlers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('health endpoint returns 200 and connected when database ping succeeds', async () => {
    vi.mocked(db.$queryRaw).mockResolvedValueOnce([{ '?column?': 1 }]);

    const response = await healthHandler();
    expect(response.status).toBe(200);

    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.data.status).toBe('ok');
    expect(json.data.database).toBe('connected');
    expect(typeof json.data.uptime).toBe('number');
    expect(json.data.timestamp).toBeDefined();
  });

  it('health endpoint returns 503 and disconnected when database ping fails', async () => {
    vi.mocked(db.$queryRaw).mockRejectedValueOnce(new Error('Connection timeout to PostgreSQL'));

    const response = await healthHandler();
    expect(response.status).toBe(503);

    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.data.status).toBe('unavailable');
    expect(json.data.database).toBe('disconnected');
  });

  it('version endpoint returns 200 with safe build metadata and no secrets', async () => {
    const response = await versionHandler();
    expect(response.status).toBe(200);

    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.data.version).toBe('0.1.0');
    expect(json.data.environment).toBeDefined();
    expect(json.data.buildTime).toBeDefined();

    // Verify absence of sensitive environment variables
    const serialized = JSON.stringify(json);
    expect(serialized).not.toContain('password');
    expect(serialized).not.toContain('DATABASE_URL');
    expect(serialized).not.toContain('JWT_SECRET');
  });
});
