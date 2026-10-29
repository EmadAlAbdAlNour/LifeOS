// Life OS — Typed API Client Goals Namespace Tests
// Standards: FR-GOAL-001..007, NFR-VAL-003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LifeOsApiClient } from '../src';

describe('LifeOsApiClient.goals', () => {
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

  it('lists goals with query filter', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: [{ id: 'g-1', title: 'Run Marathon', progressPercentage: 50 }],
        meta: { total: 1, page: 1, limit: 20 },
      }),
    });

    const goals = await client.goals.list({ status: 'ACTIVE' });
    expect(goals).toHaveLength(1);
    expect(goals[0].progressPercentage).toBe(50);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/goals?status=ACTIVE'),
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('creates goal with typed input', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 201,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: { id: 'g-new', title: 'New Goal', metricType: 'NUMERIC' },
      }),
    });

    const created = await client.goals.create({
      title: 'New Goal',
      metricType: 'NUMERIC',
      targetValue: 100,
    });
    expect(created.id).toBe('g-new');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/goals',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          title: 'New Goal',
          metricType: 'NUMERIC',
          targetValue: 100,
        }),
      })
    );
  });

  it('adds milestone to goal', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 201,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: { id: 'gm-1', title: 'Milestone 1', isCompleted: false },
      }),
    });

    const milestone = await client.goals.addMilestone('g-1', {
      title: 'Milestone 1',
    });
    expect(milestone.id).toBe('gm-1');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/goals/g-1/milestones',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ title: 'Milestone 1' }),
      })
    );
  });
});
