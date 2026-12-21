// Life OS Mobile — The offline read cache: which calls are reads, and what a
// failed read does.
// Standards: FR-DATA-002, NFR-ERR-001
//
// The bug these cover: `home.getReceipt` was not recognised as a read, so a
// failed receipt load was queued as a *write* and answered with a fabricated
// `{}`. The home screen painted that object as a receipt, threw on its missing
// `lines`, and — when the failure came back as a 4xx instead — stayed on
// "Nothing on the receipt yet. Add the first item." for a day that was not
// empty. Two rules come out of it: a read is never queued, and a read that
// cannot be answered from the network or the cache fails instead of inventing
// an answer.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { LifeOsApiClient } from '@lifeos/api-client';
import { isReadCall } from '../src/services/offline';

interface RecordedCall {
  readonly namespace: string;
  readonly method: string;
  readonly http: string;
}

function recordingFetch(record: RecordedCall[], ns: string, fn: string): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    record.push({ namespace: ns, method: fn, http: (init?.method ?? 'GET').toUpperCase() });
    return new Response(JSON.stringify({ success: true, data: {} }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
}

describe('read and write classification', () => {
  it('classifies every client method by the HTTP verb it actually sends', async () => {
    const record: RecordedCall[] = [];
    const client = new LifeOsApiClient({ baseUrl: 'https://api.test', timeoutMs: 0 });
    const visited: RecordedCall[] = [];

    for (const namespace of Object.keys(client)) {
      const group = (client as unknown as Record<string, unknown>)[namespace];
      if (!group || typeof group !== 'object') continue;
      for (const key of Object.keys(group)) {
        const value = (group as Record<string, unknown>)[key];
        if (typeof value !== 'function') continue;

        // A fresh client per method so the fake fetch can name it.
        const one = new LifeOsApiClient({
          baseUrl: 'https://api.test',
          timeoutMs: 0,
          fetch: recordingFetch(record, namespace, key),
        });
        const target = (one as unknown as Record<string, Record<string, (...a: unknown[]) => Promise<unknown>>>)[namespace];
        try {
          await target[key]({}, {});
        } catch {
          // A method that rejects before reaching fetch is not a method this
          // test can classify; it also never reached the network.
        }
        const sent = record.filter((call) => call.namespace === namespace && call.method === key);
        for (const call of sent) visited.push(call);
      }
    }

    expect(visited.length).toBeGreaterThan(30);
    const misclassified = visited.filter(
      (call) => isReadCall(`${call.namespace}.${call.method}`) !== (call.http === 'GET')
    );
    expect(misclassified.map((c) => `${c.namespace}.${c.method} sends ${c.http}`)).toEqual([]);
  });

  it('names the receipt, the snapshot and the weekly review as reads', () => {
    expect(isReadCall('home.getReceipt')).toBe(true);
    expect(isReadCall('home.getSnapshot')).toBe(true);
    expect(isReadCall('review.getWeekly')).toBe(true);
    expect(isReadCall('finances.cashFlow.getMonthlySummary')).toBe(true);
    expect(isReadCall('tasks.list')).toBe(true);
    expect(isReadCall('tasks.create')).toBe(false);
    expect(isReadCall('home.closeDay')).toBe(false);
    expect(isReadCall('home.reopenDay')).toBe(false);
  });
});

describe('a failed read', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.resetModules();
  });

  // One module graph for the whole test, with a network that can be switched
  // off between calls: that is what a phone does.
  async function loadWithNetwork() {
    const mode: { down: boolean; body: unknown } = { down: false, body: {} };
    globalThis.fetch = (async () => {
      if (mode.down) throw new TypeError('Network request failed');
      return new Response(JSON.stringify({ success: true, data: mode.body }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as unknown as typeof fetch;
    const offline = await import('../src/services/offline');
    const api = await import('../src/services/api');
    return { mode, offline, api };
  }

  it('never queues itself as a write and never invents an answer', async () => {
    vi.resetModules();
    const { mode, offline, api } = await loadWithNetwork();
    mode.down = true;

    await expect(api.apiClient.home.getReceipt()).rejects.toThrow();
    expect(await offline.pendingWrites()).toEqual([]);
  });

  it('writes what it received and reads it back', async () => {
    vi.resetModules();
    const receipt = { date: '2026-12-18', lines: [{ id: 't1' }], totalCount: 1, closedCount: 0 };
    const { mode, offline, api } = await loadWithNetwork();
    mode.body = receipt;

    expect(await api.apiClient.home.getReceipt()).toEqual(receipt);
    expect(await offline.readCached('home.getReceipt')).toEqual(receipt);
  });

  it('answers from the cache when the network is gone, and says the answer is cached', async () => {
    vi.resetModules();
    const receipt = { date: '2026-12-18', lines: [], totalCount: 0, closedCount: 0 };
    const { mode, offline, api } = await loadWithNetwork();
    mode.body = receipt;

    await api.apiClient.home.getReceipt();
    expect(offline.wasServedFromCache('home.getReceipt')).toBe(false);

    mode.down = true;
    expect(await api.apiClient.home.getReceipt()).toEqual(receipt);
    expect(offline.wasServedFromCache('home.getReceipt')).toBe(true);
  });

  it('is still there on the next open of the app', async () => {
    vi.resetModules();
    const receipt = { date: '2026-12-18', lines: [{ id: 't1' }], totalCount: 1, closedCount: 0 };
    const first = await loadWithNetwork();
    first.mode.body = receipt;
    await first.api.apiClient.home.getReceipt();

    // A later launch: fresh module state, the same device storage.
    vi.resetModules();
    const next = await import('../src/services/offline');
    expect(await next.readCached('home.getReceipt')).toEqual(receipt);
  });

  it('is dropped from a queue an earlier build poisoned with it', async () => {
    vi.resetModules();
    const { offline } = await loadWithNetwork();
    await offline.enqueueWrite({ path: 'home.getReceipt', args: [], affects: ['home.list'] });
    expect((await offline.pendingWrites()).length).toBe(1);

    const sent: string[] = [];
    await offline.flushQueue(async (path) => {
      sent.push(path);
    });
    expect(sent).toEqual([]);
    expect(await offline.pendingWrites()).toEqual([]);
  });
});

describe('a cached copy knows when it was taken', () => {
  it('stamps the write and hands the time back', async () => {
    const offline = await import('../src/services/offline');
    await offline.writeCache('home.getDashboard:[]', { any: 'value' });
    const at = await offline.readCacheAt('home.getDashboard:[]');
    expect(at).toBeTruthy();
    const when = new Date(String(at)).getTime();
    expect(Number.isNaN(when)).toBe(false);
    // Within a minute of now: the stamp is the write, not a constant.
    expect(Math.abs(Date.now() - when)).toBeLessThan(60_000);
  });

  it('has no time for a key that was never written', async () => {
    const offline = await import('../src/services/offline');
    expect(await offline.readCacheAt('never.written:[]')).toBeNull();
  });
});

describe('a refused write can be retried or discarded', () => {
  it('keeps it while the retry still fails, and drops it when it lands', async () => {
    const offline = await import('../src/services/offline');
    const write = await offline.enqueueWrite({ path: 'tasks.create', args: [{ title: 'x' }], affects: [] });
    // A server refusal is not an offline error: it moves to the failed list.
    // A 4xx is the request's fault, so it is refused rather than kept.
    await offline.flushQueue(async () => {
      throw Object.assign(new Error('422 refused'), { status: 422 });
    });
    const failed = await offline.failedWrites();
    const mine = failed.find((item) => item.id === write.id);
    expect(mine).toBeTruthy();
    expect(mine?.reason).toContain('422');

    const stillFailed = await offline.retryFailedWrite(write.id, async () => {
      throw Object.assign(new Error('422 again'), { status: 422 });
    });
    expect(stillFailed).toBe(false);
    expect((await offline.failedWrites()).some((item) => item.id === write.id)).toBe(true);

    const sent = await offline.retryFailedWrite(write.id, async () => undefined);
    expect(sent).toBe(true);
    expect((await offline.failedWrites()).some((item) => item.id === write.id)).toBe(false);
  });

  it('shows a screen only the writes it owns', async () => {
    const offline = await import('../src/services/offline');
    const mine = { id: '1', path: 'finances.transactions.create', args: [], createdAt: '', affects: [], failedAt: '', reason: 'x' };
    const theirs = { id: '2', path: 'tasks.create', args: [], createdAt: '', affects: [], failedAt: '', reason: 'x' };
    expect(offline.failedForNamespace([mine, theirs], 'finances').map((w) => w.id)).toEqual(['1']);
    expect(offline.failedForNamespace([mine, theirs], 'tasks').map((w) => w.id)).toEqual(['2']);
  });

  it('discards one on request', async () => {
    const offline = await import('../src/services/offline');
    const write = await offline.enqueueWrite({ path: 'tasks.update', args: [{ id: 'a' }], affects: [] });
    await offline.flushQueue(async () => {
      throw Object.assign(new Error('400 refused'), { status: 400 });
    });
    expect((await offline.failedWrites()).some((item) => item.id === write.id)).toBe(true);
    await offline.discardFailedWrite(write.id);
    expect((await offline.failedWrites()).some((item) => item.id === write.id)).toBe(false);
  });
});
