'use client';

// Browser persistence for the web client's read-through cache and ordered write queue.
// Never cache credentials: the API authenticates with httpOnly cookies.
const CACHE_PREFIX = 'lifeos_web_cache:';
const QUEUE_KEY = 'lifeos_web_write_queue';
const FAILED_KEY = 'lifeos_web_failed_writes';
const RESOLVED_IDS_KEY = 'lifeos_web_resolved_pending_ids';

export interface QueuedWrite {
  id: string;
  path: string;
  args: readonly unknown[];
  createdAt: string;
  affects: readonly string[];
  optimisticId?: string;
}
export interface FailedWrite extends QueuedWrite {
  failedAt: string;
  reason: string;
}

const READ_METHODS = new Set([
  'me', 'query', 'list', 'get', 'getMonthlySummary', 'getSnapshot',
  'getReceipt', 'getDashboard', 'getWeekly', 'exportCsv',
  'exportMarkdown', 'exportBatch', 'export',
]);
export const isReadCall = (path: string): boolean =>
  READ_METHODS.has(path.split('.').pop() ?? '');
export const cacheKeyFor = (path: string, args: readonly unknown[]): string =>
  `${path}:${JSON.stringify(args)}`;

function get(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function set(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return window.localStorage.getItem(key) === value;
  } catch {
    return false;
  }
}

function notifyQueueChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('lifeos:offline-queue-change'));
  }
}
function remove(key: string): void {
  try { window.localStorage.removeItem(key); } catch { /* Best effort. */ }
}

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = get(CACHE_PREFIX + key);
    return raw ? JSON.parse(raw) as T : null;
  } catch { return null; }
}
export async function readCacheAt(key: string): Promise<string | null> {
  return get(CACHE_PREFIX + key + ':at');
}
export async function writeCache(key: string, value: unknown): Promise<void> {
  set(CACHE_PREFIX + key, JSON.stringify(value));
  set(CACHE_PREFIX + key + ':at', new Date().toISOString());
}
export async function dropCache(key: string): Promise<void> {
  remove(CACHE_PREFIX + key);
  remove(CACHE_PREFIX + key + ':at');
}
const servedFromCache = new Set<string>();
const resolvedPendingIds = new Map<string, string>();
let lastCachedAt: string | null = null;
export function getLastCachedAt(): string | null { return lastCachedAt; }
export function markServedFromCache(path: string, cached: boolean, cachedAt?: string | null): void {
  if (cached) {
    servedFromCache.add(path);
    lastCachedAt = cachedAt ?? null;
  } else {
    servedFromCache.delete(path);
    lastCachedAt = null;
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('lifeos:offline-cache-change'));
}

export async function resolvePendingId(id: string): Promise<string | null> {
  if (!id.startsWith('pending-')) return null;
  const inMemory = resolvedPendingIds.get(id);
  if (inMemory) return inMemory;
  try {
    const ids = JSON.parse(get(RESOLVED_IDS_KEY) ?? '{}') as Record<string, string>;
    const resolved = ids[id] ?? null;
    if (resolved) resolvedPendingIds.set(id, resolved);
    return resolved;
  } catch {
    return null;
  }
}

async function rememberResolvedId(pendingId: string, serverId: string, write: QueuedWrite, result: unknown): Promise<void> {
  // The server has already committed the create. Never reclassify it as failed
  // because a small alias record could not be persisted.
  resolvedPendingIds.set(pendingId, serverId);
  try {
    const ids = JSON.parse(get(RESOLVED_IDS_KEY) ?? '{}') as Record<string, string>;
    ids[pendingId] = serverId;
    set(RESOLVED_IDS_KEY, JSON.stringify(ids));
  } catch {
    // In-memory mapping still protects the open editor for this session.
  }

  const row = result && typeof result === 'object' ? result as Record<string, unknown> : null;
  if (!row) return;
  for (const key of write.affects) {
    const list = await readCache<unknown[]>(key);
    if (!Array.isArray(list)) continue;
    await writeCache(key, list.map((item) =>
      (item as { id?: string } | null)?.id === pendingId ? row : item));
  }
}
export function wasServedFromCache(path: string): boolean {
  return servedFromCache.has(path);
}
async function loadQueue(): Promise<QueuedWrite[]> {
  try { return JSON.parse(get(QUEUE_KEY) ?? '[]') as QueuedWrite[]; } catch { return []; }
}
async function saveQueue(queue: QueuedWrite[]): Promise<void> {
  const serialized = JSON.stringify(queue);
  if (!set(QUEUE_KEY, serialized)) {
    throw new Error('Browser storage is unavailable. The change was not queued; please keep this page open and retry.');
  }
}
export async function pendingWrites(): Promise<QueuedWrite[]> { return loadQueue(); }
export async function failedWrites(): Promise<FailedWrite[]> {
  try { return JSON.parse(get(FAILED_KEY) ?? '[]') as FailedWrite[]; } catch { return []; }
}
export async function discardFailedWrite(id: string): Promise<void> {
  const serialized = JSON.stringify((await failedWrites()).filter((item) => item.id !== id));
  if (!set(FAILED_KEY, serialized)) throw new Error('Could not update the saved failed-write list.');
  notifyQueueChange();
}
export async function enqueueWrite(write: Omit<QueuedWrite, 'id' | 'createdAt'>): Promise<QueuedWrite> {
  const entry: QueuedWrite = {
    ...write,
    id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };
  const queue = await loadQueue();
  queue.push(entry);
  await saveQueue(queue);
  notifyQueueChange();
  return entry;
}
export function isOfflineError(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  // An HTTP response, including 4xx/5xx, is not an offline condition. Queueing
  // validation or permission errors would replay an operation the server rejected.
  if (typeof status === 'number') return status === 0;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  return error instanceof Error && /network|fetch failed|failed to fetch|load failed|timed? ?out|connection (?:lost|reset|refused)/i.test(error.message);
}
type Runner = (path: string, args: readonly unknown[]) => Promise<unknown>;
export async function flushQueue(run: Runner): Promise<{ sent: number; failed: number }> {
  const queue = await loadQueue();
  const remaining: QueuedWrite[] = [];
  const failures: FailedWrite[] = [];
  let sent = 0;
  for (let i = 0; i < queue.length; i += 1) {
    const write = queue[i];
    if (isReadCall(write.path)) continue;
    try {
      const result = await run(write.path, write.args);
      if (write.optimisticId && result && typeof result === 'object') {
        const serverId = (result as { id?: unknown }).id;
        if (typeof serverId === 'string' && serverId) {
          await rememberResolvedId(write.optimisticId, serverId, write, result);
        }
      }
      if (!write.optimisticId) {
        // A queued update/delete/completion can change any derived list or detail.
        // Drop every affected cache so the next read cannot resurrect stale data.
        for (const key of write.affects) await dropCache(key);
      }
      sent += 1;
    } catch (error) {
      if (isOfflineError(error)) {
        remaining.push(...queue.slice(i));
        break;
      }
      failures.push({
        ...write,
        failedAt: new Date().toISOString(),
        reason: error instanceof Error ? error.message : String(error),
      });
      for (const key of write.affects) {
        if (write.optimisticId) {
          const list = await readCache<unknown[]>(key);
          if (Array.isArray(list)) await writeCache(key, list.filter((item) =>
            (item as { id?: string })?.id !== write.optimisticId));
        } else {
          await dropCache(key);
        }
      }
    }
  }
  await saveQueue(remaining);
  if (failures.length) {
    const serialized = JSON.stringify([...(await failedWrites()), ...failures]);
    if (!set(FAILED_KEY, serialized)) throw new Error('Could not persist rejected offline writes.');
  }
  if (sent > 0 || failures.length > 0 || queue.length !== remaining.length) notifyQueueChange();
  return { sent, failed: failures.length };
}
export async function retryFailedWrite(id: string, run: Runner): Promise<boolean> {
  const write = (await failedWrites()).find((item) => item.id === id);
  if (!write) return false;
  try {
    const result = await run(write.path, write.args);
    if (write.optimisticId && result && typeof result === 'object') {
      const serverId = (result as { id?: unknown }).id;
      if (typeof serverId === 'string' && serverId) {
        await rememberResolvedId(write.optimisticId, serverId, write, result);
      }
    }
    await discardFailedWrite(id);
    notifyQueueChange();
    return true;
  } catch (error) {
    const rows = await failedWrites();
    const serialized = JSON.stringify(rows.map((item) => item.id === id ? {
      ...item,
      failedAt: new Date().toISOString(),
      reason: error instanceof Error ? error.message : String(error),
    } : item));
    set(FAILED_KEY, serialized);
    notifyQueueChange();
    return false;
  }
}
export function failedForNamespace(rows: readonly FailedWrite[], namespace: string): FailedWrite[] {
  return rows.filter((row) => row.path.startsWith(namespace + '.'));
}
export async function addToCachedList(key: string, item: unknown): Promise<void> {
  const list = await readCache<unknown[]>(key);
  await writeCache(key, Array.isArray(list) ? [item, ...list] : [item]);
}
