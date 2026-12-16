// Life OS — Typed API Client Habits Namespace Tests
// Standards: FR-HABIT-001..015, NFR-VAL-003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LifeOsApiClient } from '../src';

describe('LifeOsApiClient.habits', () => {
  const fetchMock = vi.fn();
  let client: LifeOsApiClient;

  beforeEach(() => {
    vi.clearAllMocks();
    client = new LifeOsApiClient({
      baseUrl: 'http://localhost:3000',
      fetch: fetchMock as unknown as typeof fetch,
      tokenProvider: {
        getAccessToken: async () => 'test-access-token',
      },
    });
  });

  it('lists habits with query filter', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: [{ id: 'h-1', title: 'Reading', type: 'POSITIVE' }],
        meta: { total: 1, page: 1, limit: 20 },
      }),
    });

    const habits = await client.habits.list({ type: 'POSITIVE' });
    expect(habits).toHaveLength(1);
    expect(habits[0].title).toBe('Reading');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/habits?type=POSITIVE'),
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('creates habit record via client.habits.records.create', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 201,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: {
          id: 'rec-1',
          habitDefinitionId: 'h-1',
          recordType: 'REGULAR_COMPLETION',
        },
      }),
    });

    const record = await client.habits.records.create({
      habitDefinitionId: 'h-1',
      recordType: 'REGULAR_COMPLETION',
    });
    expect(record.id).toBe('rec-1');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/habits/records',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          habitDefinitionId: 'h-1',
          recordType: 'REGULAR_COMPLETION',
        }),
      })
    );
  });
});
