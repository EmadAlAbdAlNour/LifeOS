import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  cacheKeyFor,
  discardFailedWrite,
  enqueueWrite,
  failedWrites,
  flushQueue,
  isReadCall,
  isOfflineError,
  getLastCachedAt,
  markServedFromCache,
  resolvePendingId,
  pendingWrites,
  readCache,
  readCacheAt,
  retryFailedWrite,
  writeCache,
} from '../src/lib/offline';

const values = new Map<string, string>();
const fakeWindow = {
  localStorage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  },
  dispatchEvent: vi.fn(),
};

describe('web offline persistence', () => {
  beforeEach(() => {
    values.clear();
    vi.stubGlobal('window', fakeWindow);
    vi.stubGlobal('navigator', { onLine: true });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('classifies reads separately from writes', () => {
    expect(isReadCall('tasks.list')).toBe(true);
    expect(isReadCall('home.getReceipt')).toBe(true);
    expect(isReadCall('finances.transactions.list')).toBe(true);
    expect(isReadCall('finances.cashFlow.getMonthlySummary')).toBe(true);
    expect(isReadCall('finances.transactions.create')).toBe(false);
    expect(isReadCall('finances.budgets.set')).toBe(false);
    expect(isReadCall('home.closeDay')).toBe(false);
  });

  it('persists a successful response and its timestamp', async () => {
    const key = cacheKeyFor('tasks.list', []);
    await writeCache(key, [{ id: 't1' }]);
    expect(await readCache(key)).toEqual([{ id: 't1' }]);
    expect(new Date(String(await readCacheAt(key))).getTime()).not.toBeNaN();
  });

  it('exposes a cache timestamp when cached data is served', async () => {
    const key = cacheKeyFor('home.getDashboard', []);
    await writeCache(key, { greeting: 'hello' });
    const timestamp = await readCacheAt(key);
    markServedFromCache('home.getDashboard', true, timestamp);
    expect(getLastCachedAt()).toBe(timestamp);
    markServedFromCache('home.getDashboard', false);
    expect(getLastCachedAt()).toBeNull();
  });

  it('does not mistake server HTTP errors for offline network failures', () => {
    expect(isOfflineError(Object.assign(new Error('server error'), { status: 503 }))).toBe(false);
    expect(isOfflineError(Object.assign(new Error('validation'), { status: 422 }))).toBe(false);
    expect(isOfflineError(new TypeError('Failed to fetch'))).toBe(true);
  });

  it('does not report a write as queued when browser storage cannot persist it', async () => {
    vi.spyOn(fakeWindow.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    await expect(enqueueWrite({
      path: 'tasks.create',
      args: [{ title: 'not saved' }],
      affects: [],
    })).rejects.toThrow(/not queued/i);
  });

  it('replays queued writes in order and retains the remainder on a network failure', async () => {
    await enqueueWrite({ path: 'tasks.create', args: [{ title: 'first' }], affects: [] });
    await enqueueWrite({ path: 'tasks.create', args: [{ title: 'second' }], affects: [] });
    const sent: string[] = [];
    const result = await flushQueue(async (_path, args) => {
      const title = String((args[0] as { title: string }).title);
      sent.push(title);
      if (title === 'second') throw new TypeError('Network request failed');
    });
    expect(sent).toEqual(['first', 'second']);
    expect(result).toEqual({ sent: 1, failed: 0 });
    expect((await pendingWrites()).map((write) => (write.args[0] as { title: string }).title)).toEqual(['second']);
  });

  it('invalidates cached list and detail data after a queued update succeeds', async () => {
    const listKey = cacheKeyFor('tasks.list', []);
    const detailKey = cacheKeyFor('tasks.get', ['task-1']);
    await writeCache(listKey, [{ id: 'task-1', title: 'Before' }]);
    await writeCache(detailKey, { id: 'task-1', title: 'Before' });
    await enqueueWrite({
      path: 'tasks.update',
      args: ['task-1', { title: 'After' }],
      affects: ['tasks.list', listKey, detailKey],
    });
    await flushQueue(async () => ({ id: 'task-1', title: 'After' }));
    expect(await readCache(listKey)).toBeNull();
    expect(await readCache(detailKey)).toBeNull();
  });

  it('maps optimistic IDs to server IDs after a queued create syncs', async () => {
    const write = await enqueueWrite({
      path: 'notes.create',
      args: [{ title: 'Offline note' }],
      affects: ['notes.list'],
      optimisticId: 'pending-note-1',
    });
    await writeCache('notes.list', [{ id: 'pending-note-1', title: 'Offline note', __pending: true }]);
    await flushQueue(async () => ({ id: 'server-note-1', title: 'Offline note' }));
    expect(await resolvePendingId('pending-note-1')).toBe('server-note-1');
    expect(await readCache('notes.list')).toEqual([{ id: 'server-note-1', title: 'Offline note' }]);
    expect((await pendingWrites()).some((item) => item.id === write.id)).toBe(false);
  });

  it('moves a server-rejected write to the failed list and supports retry/discard', async () => {
    const write = await enqueueWrite({ path: 'tasks.create', args: [{ title: 'rejected' }], affects: [] });
    const result = await flushQueue(async () => {
      throw Object.assign(new Error('422 rejected'), { status: 422 });
    });
    expect(result.failed).toBe(1);
    expect((await failedWrites()).some((item) => item.id === write.id)).toBe(true);
    expect(await retryFailedWrite(write.id, async () => undefined)).toBe(true);
    expect((await failedWrites()).some((item) => item.id === write.id)).toBe(false);

    const another = await enqueueWrite({ path: 'tasks.create', args: [{ title: 'discard' }], affects: [] });
    await flushQueue(async () => { throw Object.assign(new Error('400 rejected'), { status: 400 }); });
    expect((await failedWrites()).some((item) => item.id === another.id)).toBe(true);
    await discardFailedWrite(another.id);
    expect((await failedWrites()).some((item) => item.id === another.id)).toBe(false);
  });
});
