'use client';

// Browser persistence for the web client's read-through cache and ordered write queue.
// Never cache credentials: the API authenticates with httpOnly cookies.
const CACHE_PREFIX = 'lifeos_web_cache:';
const QUEUE_KEY = 'lifeos_web_write_queue';
const FAILED_KEY = 'lifeos_web_failed_writes';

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
function set(key: string, value: string): void {
  try { window.localStorage.setItem(key, value); } catch { /* Storage can be disabled or full. */ }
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
let lastCachedAt: string | null = null;
export function getLastCachedAt(): string | null { return lastCachedAt; }
export function markServedFromCache(path: string, cached: boolean): void {
  if (cached) servedFromCache.add(path);
  else servedFromCache.delete(path);
}
export function wasServedFromCache(path: string): boolean {
  return servedFromCache.has(path);
}
async function loadQueue(): Promise<QueuedWrite[]> {
  try { return JSON.parse(get(QUEUE_KEY) ?? '[]') as QueuedWrite[]; } catch { return []; }
}
async function saveQueue(queue: QueuedWrite[]): Promise<void> {
  set(QUEUE_KEY, JSON.stringify(queue));
}
export async function pendingWrites(): Promise<QueuedWrite[]> { return loadQueue(); }
export async function failedWrites(): Promise<FailedWrite[]> {
  try { return JSON.parse(get(FAILED_KEY) ?? '[]') as FailedWrite[]; } catch { return []; }
}
export async function discardFailedWrite(id: string): Promise<void> {
  set(FAILED_KEY, JSON.stringify((await failedWrites()).filter((item) => item.id !== id)));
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
  return entry;
}
export function isOfflineError(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  if (typeof status === 'number') return status >= 500 || status === 0;
  return error instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine);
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
      await run(write.path, write.args);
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
  if (failures.length) set(FAILED_KEY, JSON.stringify([...(await failedWrites()), ...failures]));
  return { sent, failed: failures.length };
}
export async function retryFailedWrite(id: string, run: Runner): Promise<boolean> {
  const write = (await failedWrites()).find((item) => item.id === id);
  if (!write) return false;
  try {
    await run(write.path, write.args);
    await discardFailedWrite(id);
    return true;
  } catch (error) {
    const rows = await failedWrites();
    set(FAILED_KEY, JSON.stringify(rows.map((item) => item.id === id ? {
      ...item,
      failedAt: new Date().toISOString(),
      reason: error instanceof Error ? error.message : String(error),
    } : item)));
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
