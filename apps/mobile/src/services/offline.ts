// Life OS Mobile — Offline reads and queued writes
// Standards: FR-DATA-002, NFR-ERR-001
//
// Two problems, one file. Opening the app on a slow connection showed empty
// screens until a round trip finished, and a write made with no connection was
// simply lost. The fix is a read-through cache that paints the last data at
// once and refreshes behind it, and a queue that holds a write until the
// server can take it.
//
// What the queue does and does not promise:
// - A queued write is shown immediately as pending, with the user's own input.
// - It is replayed in the order it was made, one at a time, when a later
//   request succeeds or on the flush interval.
// - If the server rejects it, it is dropped from the queue and reported: the
//   optimistic copy is removed from the cache so the screen stops claiming it
//   exists, and the failure is kept in a list the UI can read. Nothing is
//   retried forever and nothing is silently discarded.
// - Two queued writes to the same record are replayed in order, so the later
//   one lands last and wins. They are not merged, and the first is not
//   rewritten to match the second: the server sees the same sequence a
//   connected user would have produced.

import { storage } from './storage';

// v2: the dashboard DTO gained per-currency finance strings and connected
// counts, so a v1 cached dashboard must not paint as if it were current.
const CACHE_PREFIX = 'lifeos_cache:v2:';
const AT_SUFFIX = ':at';
const QUEUE_KEY = 'lifeos_write_queue';
const FAILED_KEY = 'lifeos_failed_writes';

export interface QueuedWrite {
  readonly id: string;
  /** Where it goes back to: 'tasks.create', 'notes.update', and so on. */
  readonly path: string;
  readonly args: readonly unknown[];
  readonly createdAt: string;
  /** The cache keys whose contents this write changes. */
  readonly affects: readonly string[];
  /** What to drop from the cache if the server rejects it. */
  readonly optimisticId?: string;
}

export interface FailedWrite extends QueuedWrite {
  readonly failedAt: string;
  readonly reason: string;
}

/**
 * Which client calls are reads.
 *
 * A read is a GET: it can be answered from the last successful response and it
 * must never be queued as a write. The names here are the client's own method
 * names, and a test walks the real client so a new method cannot land on the
 * wrong side of this line. Reading the wrong side is not cosmetic: a failed
 * read that is treated as a write gets a fabricated `{}` back, which every
 * screen then renders as if it were data.
 */
const READ_METHODS: ReadonlySet<string> = new Set([
  'me',
  // The shell's search is a GET: a failed search is a failed read, never a
  // queued write.
  'query',
  'list',
  'get',
  'getMonthlySummary',
  'getSnapshot',
  'getReceipt',
  'getDashboard',
  'getWeekly',
  'exportCsv',
  'exportMarkdown',
  'exportBatch',
  'export',
  // Connected LifeOS reads (local connected namespace, and the names the
  // shared client may use for the same GETs).
  'listAreas',
  'getArea',
  'areaOverview',
  'getAreaOverview',
  'overview',
  'getRelated',
  'related',
  'listInbox',
  'getInbox',
  'searchGrouped',
  'searchRecent',
  'getSearchRecent',
  'recent',
  'organizeSuggestions',
  'getOrganizeSuggestions',
  'suggestions',
  'getCalendar',
  'calendar',
  'entityOptions',
  'getOptions',
  'options',
]);

/** True for a `namespace.method` path that only reads. */
export function isReadCall(path: string): boolean {
  const method = path.split('.').pop() ?? '';
  return READ_METHODS.has(method);
}

/** The cache key one call's answer lives under: the path and its exact arguments. */
export function cacheKeyFor(path: string, args: readonly unknown[]): string {
  return `${path}:${JSON.stringify(args)}`;
}

/** The last successful answer for one call, for a screen to paint before it asks again. */
export async function readCached<T>(path: string, args: readonly unknown[] = []): Promise<T | null> {
  return readCache<T>(cacheKeyFor(path, args));
}

// A read that the cache answered is not fresh. Screens ask right after a load so
// they can say so instead of showing old numbers as if they were today's.
const servedFromCachePaths = new Set<string>();

export function markServedFromCache(path: string, fromCache: boolean): void {
  if (fromCache) servedFromCachePaths.add(path);
  else servedFromCachePaths.delete(path);
}

export function wasServedFromCache(path: string): boolean {
  return servedFromCachePaths.has(path);
}

/** When the cached copy for this key was written, or null if there is none. */
export async function readCacheAt(key: string): Promise<string | null> {
  try {
    return await storage.getCachedValue(CACHE_PREFIX + key + AT_SUFFIX);
  } catch {
    return null;
  }
}

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = await storage.getCachedValue(CACHE_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function writeCache(key: string, value: unknown): Promise<void> {
  try {
    await storage.setCachedValue(CACHE_PREFIX + key, JSON.stringify(value));
    // When this copy was taken. A cached screen that cannot say how old it is
    // is showing yesterday's numbers as today's.
    await storage.setCachedValue(CACHE_PREFIX + key + AT_SUFFIX, new Date().toISOString());
  } catch {
    // A cache that cannot be written is not a reason to fail the request.
  }
}

export async function dropCache(key: string): Promise<void> {
  try {
    await storage.removeCachedValue(CACHE_PREFIX + key);
  } catch {
    // ignore
  }
}

async function loadQueue(): Promise<QueuedWrite[]> {
  try {
    const raw = await storage.getCachedValue(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedWrite[]) : [];
  } catch {
    return [];
  }
}

async function saveQueue(queue: QueuedWrite[]): Promise<void> {
  await storage.setCachedValue(QUEUE_KEY, JSON.stringify(queue));
}

export async function pendingWrites(): Promise<QueuedWrite[]> {
  return loadQueue();
}

export async function failedWrites(): Promise<FailedWrite[]> {
  try {
    const raw = await storage.getCachedValue(FAILED_KEY);
    return raw ? (JSON.parse(raw) as FailedWrite[]) : [];
  } catch {
    return [];
  }
}

/** The refused writes a screen owns: the ones whose call path starts with its namespace. */
export function failedForNamespace(all: readonly FailedWrite[], namespace: string): FailedWrite[] {
  return all.filter((write) => write.path.startsWith(namespace));
}

/** Drops one refused write from the list the screen shows. */
export async function discardFailedWrite(id: string): Promise<void> {
  const previous = await failedWrites();
  const next = previous.filter((write) => write.id !== id);
  await storage.setCachedValue(FAILED_KEY, JSON.stringify(next));
}

/**
 * Sends one refused write again. On success it leaves the list; while the
 * network is still down it stays, with the reason it last gave.
 */
export async function retryFailedWrite(
  id: string,
  run: (path: string, args: readonly unknown[]) => Promise<unknown>
): Promise<boolean> {
  const previous = await failedWrites();
  const write = previous.find((item) => item.id === id);
  if (!write) return false;
  try {
    await run(write.path, write.args);
    await discardFailedWrite(id);
    return true;
  } catch (error) {
    const next = previous.map((item) =>
      item.id === id
        ? {
            ...item,
            failedAt: new Date().toISOString(),
            reason: error instanceof Error ? error.message : String(error),
          }
        : item
    );
    await storage.setCachedValue(FAILED_KEY, JSON.stringify(next));
    return false;
  }
}

export async function enqueueWrite(write: Omit<QueuedWrite, 'id' | 'createdAt'>): Promise<QueuedWrite> {
  const queue = await loadQueue();
  const entry: QueuedWrite = {
    ...write,
    id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };
  queue.push(entry);
  await saveQueue(queue);
  return entry;
}

/** True for a failure that means "the server was not reached", not "the server said no". */
export function isOfflineError(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  if (typeof status === 'number') {
    // A 5xx is the server's problem, not the request's: it may succeed later.
    return status >= 500 || status === 0;
  }
  // No status at all means the request never got an answer.
  return true;
}

type Runner = (path: string, args: readonly unknown[]) => Promise<unknown>;

/**
 * Replays the queue in order. The first write that fails with a rejection (not
 * an outage) is reported and dropped, and the rest still go.
 */
export async function flushQueue(run: Runner): Promise<{ sent: number; failed: number }> {
  const queue = await loadQueue();
  if (queue.length === 0) return { sent: 0, failed: 0 };

  const remaining: QueuedWrite[] = [];
  const failures: FailedWrite[] = [];
  let sent = 0;

  for (let i = 0; i < queue.length; i += 1) {
    const write = queue[i];
    // A read can only be in the queue by mistake: it is not a write to replay,
    // and sending it again would be a request nobody asked for. Dropping it
    // also cleans up a queue poisoned by an earlier build.
    if (isReadCall(write.path)) continue;
    try {
      await run(write.path, write.args);
      sent += 1;
    } catch (error) {
      if (isOfflineError(error)) {
        // Still offline: keep this and everything after it, in order.
        remaining.push(...queue.slice(i));
        break;
      }
      failures.push({
        ...write,
        failedAt: new Date().toISOString(),
        reason: error instanceof Error ? error.message : String(error),
      });
      // The server refused it, so the screen must stop showing it.
      for (const key of write.affects) {
        if (write.optimisticId) await removeFromCachedList(key, write.optimisticId);
        else await dropCache(key);
      }
    }
  }

  await saveQueue(remaining);
  if (failures.length > 0) {
    const previous = await failedWrites();
    await storage.setCachedValue(FAILED_KEY, JSON.stringify([...previous, ...failures]));
  }
  return { sent, failed: failures.length };
}

async function removeFromCachedList(key: string, id: string): Promise<void> {
  const list = await readCache<unknown[]>(key);
  if (!Array.isArray(list)) return;
  await writeCache(key, list.filter((item) => (item as { id?: string })?.id !== id));
}

/** Puts a pending copy into the cached list so the screen shows it at once. */
export async function addToCachedList(key: string, item: unknown): Promise<void> {
  const list = await readCache<unknown[]>(key);
  const next = Array.isArray(list) ? [item, ...list] : [item];
  await writeCache(key, next);
}

/** Applies an update to a cached list item. */
export async function patchCachedList(key: string, id: string, patch: Record<string, unknown>): Promise<void> {
  const list = await readCache<unknown[]>(key);
  if (!Array.isArray(list)) return;
  await writeCache(
    key,
    list.map((item) => ((item as { id?: string })?.id === id ? { ...(item as object), ...patch } : item))
  );
}
