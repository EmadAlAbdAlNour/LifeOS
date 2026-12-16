// Life OS — Typed API Client Projects Namespace Tests
// Standards: FR-PROJ-001..007, NFR-VAL-003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LifeOsApiClient } from '../src';

describe('LifeOsApiClient.projects', () => {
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

  it('lists projects with filter params', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: [{ id: 'proj-1', name: 'Life OS', progressPercentage: 50 }],
        meta: { total: 1, page: 1, limit: 20 },
      }),
    });

    const projects = await client.projects.list({ status: 'ACTIVE' });
    expect(projects).toHaveLength(1);
    expect(projects[0].progressPercentage).toBe(50);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/projects?status=ACTIVE'),
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('creates project with typed input', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 201,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: { id: 'proj-new', name: 'New Project', status: 'PLANNING' },
      }),
    });

    const created = await client.projects.create({
      name: 'New Project',
      status: 'PLANNING',
    });
    expect(created.id).toBe('proj-new');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/projects',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'New Project', status: 'PLANNING' }),
      })
    );
  });

  it('adds milestone to project', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 201,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: { id: 'm-1', title: 'Milestone 1', isCompleted: false },
      }),
    });

    const milestone = await client.projects.addMilestone('proj-1', {
      title: 'Milestone 1',
    });
    expect(milestone.id).toBe('m-1');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/projects/proj-1/milestones',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ title: 'Milestone 1' }),
      })
    );
  });
});
