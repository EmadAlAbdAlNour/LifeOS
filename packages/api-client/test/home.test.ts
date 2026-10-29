// Life OS — Typed API Client Home Namespace Tests
// Standards: FR-HOME-001..005, NFR-VAL-003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LifeOsApiClient } from '../src';

describe('LifeOsApiClient.home', () => {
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

  it('fetches daily planning snapshot via client.home.getSnapshot', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: {
          date: '2026-10-29',
          priorities: [],
          overdueTasks: [],
          pendingHabits: [],
          upcomingDeadlines: [],
          completedTasksCount: 0,
          totalTasksCount: 0,
          completedHabitsCount: 0,
          totalHabitsCount: 0,
          dailyProgressPercentage: 0,
        },
      }),
    });

    const snapshot = await client.home.getSnapshot('2026-10-29');
    expect(snapshot.date).toBe('2026-10-29');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/home/snapshot?date=2026-10-29'),
      expect.objectContaining({ method: 'GET' })
    );
  });
});
