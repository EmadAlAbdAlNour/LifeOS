// Life OS — Typed API Client Notes Namespace Tests
// Standards: FR-NOTE-001..006, NFR-VAL-003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LifeOsApiClient } from '../src';

describe('LifeOsApiClient.notes', () => {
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

  it('lists notes with search filter', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: [{ id: 'n-1', title: 'Architecture Note' }],
        meta: { total: 1, page: 1, limit: 20 },
      }),
    });

    const notes = await client.notes.list({ search: 'Architecture' });
    expect(notes).toHaveLength(1);
    expect(notes[0].title).toBe('Architecture Note');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/notes?search=Architecture'),
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('creates note with typed input', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 201,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: { id: 'n-new', title: 'New Note', content: 'Content' },
      }),
    });

    const created = await client.notes.create({
      title: 'New Note',
      content: 'Content',
    });
    expect(created.id).toBe('n-new');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/notes',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ title: 'New Note', content: 'Content' }),
      })
    );
  });

  it('exports single note markdown via client.notes.exportMarkdown', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'text/markdown' }),
      text: async () => '# Architecture Note\nSome markdown',
    });

    const md = await client.notes.exportMarkdown('n-1');
    expect(md).toContain('# Architecture Note');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/notes/n-1/export',
      expect.objectContaining({ method: 'GET' })
    );
  });
});
