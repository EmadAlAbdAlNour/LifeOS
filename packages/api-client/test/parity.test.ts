// Life OS — Full API Client SDK Parity Audit Test Suite
// Standards: M5.1 through M5.9, NFR-ERR-001, NFR-SEC-002, NFR-VAL-003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LifeOsApiClient } from '../src';

describe('LifeOsApiClient — Full SDK Parity Audit (M5.1..M5.9)', () => {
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

  it('exposes all required top-level domain namespaces', () => {
    expect(client.auth).toBeDefined();
    expect(client.finances).toBeDefined();
    expect(client.tasks).toBeDefined();
    expect(client.projects).toBeDefined();
    expect(client.habits).toBeDefined();
    expect(client.goals).toBeDefined();
    expect(client.notes).toBeDefined();
    expect(client.home).toBeDefined();
    expect(client.data).toBeDefined();
  });

  describe('M5.9 client.data', () => {
    it('calls GET /api/data/export via client.data.export()', async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          success: true,
          data: {
            exportedAt: '2026-10-29T00:00:00.000Z',
            schemaVersion: '1.0.0',
            user: { id: 'u-1', email: 'u1@example.com' },
            tasks: [],
            projects: [],
            goals: [],
            habits: [],
            habitRecords: [],
            financeCategories: [],
            transactions: [],
            budgets: [],
            savingsTargets: [],
            notes: [],
          },
        }),
      });

      const res = await client.data.export();
      expect(res.schemaVersion).toBe('1.0.0');
      expect(fetchMock).toHaveBeenCalledWith(
        'http://localhost:3000/api/data/export',
        expect.objectContaining({ method: 'GET' })
      );
    });

    it('calls POST /api/data/wipe via client.data.wipe()', async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          success: true,
          data: { erased: true, timestamp: '2026-10-29T00:00:00.000Z' },
        }),
      });

      const res = await client.data.wipe({ confirmation: 'DELETE_ACCOUNT' });
      expect(res.erased).toBe(true);
      expect(fetchMock).toHaveBeenCalledWith(
        'http://localhost:3000/api/data/wipe',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ confirmation: 'DELETE_ACCOUNT' }),
        })
      );
    });
  });

  describe('M5.2 - M5.8 Sub-namespace parity checks', () => {
    it('verifies finances sub-namespaces', () => {
      expect(typeof client.finances.categories.list).toBe('function');
      expect(typeof client.finances.transactions.list).toBe('function');
      expect(typeof client.finances.budgets.list).toBe('function');
      expect(typeof client.finances.savingsTargets.list).toBe('function');
      expect(typeof client.finances.cashFlow.getMonthlySummary).toBe('function');
    });

    it('verifies tasks methods', () => {
      expect(typeof client.tasks.list).toBe('function');
      expect(typeof client.tasks.create).toBe('function');
      expect(typeof client.tasks.complete).toBe('function');
    });

    it('verifies projects methods', () => {
      expect(typeof client.projects.list).toBe('function');
      expect(typeof client.projects.create).toBe('function');
      expect(typeof client.projects.addMilestone).toBe('function');
    });

    it('verifies habits methods', () => {
      expect(typeof client.habits.list).toBe('function');
      expect(typeof client.habits.create).toBe('function');
      expect(typeof client.habits.records.create).toBe('function');
    });

    it('verifies goals methods', () => {
      expect(typeof client.goals.list).toBe('function');
      expect(typeof client.goals.create).toBe('function');
      expect(typeof client.goals.addMilestone).toBe('function');
    });

    it('verifies notes methods', () => {
      expect(typeof client.notes.list).toBe('function');
      expect(typeof client.notes.create).toBe('function');
      expect(typeof client.notes.exportMarkdown).toBe('function');
      expect(typeof client.notes.exportBatch).toBe('function');
    });

    it('verifies home methods', () => {
      expect(typeof client.home.getSnapshot).toBe('function');
    });
  });
});
