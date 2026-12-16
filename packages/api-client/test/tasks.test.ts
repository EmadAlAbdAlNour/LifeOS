// Life OS — Typed API Client Tasks Namespace Tests
// Standards: FR-TASK-001..008, NFR-VAL-003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LifeOsApiClient } from '../src';

describe('LifeOsApiClient.tasks', () => {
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

  it('lists tasks with query filter params', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: [{ id: 'task-1', title: 'Task 1' }],
        meta: { total: 1, page: 1, limit: 20 },
      }),
    });

    const tasks = await client.tasks.list({ status: 'TODO', isPinnedForToday: true });
    expect(tasks).toHaveLength(1);
    expect(tasks[0].id).toBe('task-1');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/tasks?status=TODO&isPinnedForToday=true'),
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('creates a task with typed input', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 201,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: { id: 'task-new', title: 'New Task', priority: 'P2_HIGH' },
      }),
    });

    const created = await client.tasks.create({
      title: 'New Task',
      priority: 'P2_HIGH',
    });
    expect(created.id).toBe('task-new');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/tasks',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ title: 'New Task', priority: 'P2_HIGH' }),
      })
    );
  });

  it('completes a task via POST /api/tasks/:id/complete', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: {
          completedTask: { id: 'task-1', status: 'DONE' },
          nextTask: { id: 'task-2', status: 'TODO' },
        },
      }),
    });

    const res = await client.tasks.complete('task-1');
    expect(res.completedTask.status).toBe('DONE');
    expect(res.nextTask?.id).toBe('task-2');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/tasks/task-1/complete',
      expect.objectContaining({ method: 'POST' })
    );
  });
});
