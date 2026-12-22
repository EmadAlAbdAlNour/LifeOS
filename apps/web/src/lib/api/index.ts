'use client';

import { LifeOsApiClient } from '@lifeos/api-client';
import { deviceTimeZoneHeaders } from '../device-timezone';
import {
  addToCachedList,
  cacheKeyFor,
  enqueueWrite,
  flushQueue,
  isOfflineError,
  isReadCall,
  markServedFromCache,
  readCache,
  readCacheAt,
  resolvePendingId,
  writeCache,
} from '../offline';

// An expired session must not look like a slow page. When the API answers 401
// and the cookie refresh cannot recover it, the client calls this and the user
// lands on the sign-in screen with the screen they were on remembered. The
// auth routes themselves are excluded inside the client, so a rejected sign-in
// stays a form error rather than a redirect loop.
async function redirectToLogin(): Promise<void> {
  if (typeof window === 'undefined') return;

  const { pathname, search } = window.location;
  if (pathname.startsWith('/login') || pathname.startsWith('/register')) return;

  const from = `${pathname}${search}`;

  // The session cookie outlives the token: while it is still on the browser the
  // middleware sees a signed-in user and answers a request for /login with the
  // dashboard, which bounces the redirect straight back. Clearing it first is
  // what makes the sign-in screen reachable. A plain fetch, not the client, so
  // a 401 here cannot re-enter this function.
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
  } catch {
    // Redirect anyway: a cookie that will not clear must not trap the user.
  }

  window.location.replace(`/login?from=${encodeURIComponent(from)}`);
}

// Client-side singleton configured with cookie credentials for web App Router.
// Every request is bounded: one that never settles leaves the screen on its
// loading state with no way forward, which is indistinguishable from a hang.
const rawClient = new LifeOsApiClient({
  baseUrl: '',
  credentials: 'include',
  timeoutMs: 15000,
  // The day the API works out ("today", due dates, the receipt's countdown) is
  // the day this browser is in, so every call carries the browser's zone.
  dynamicHeaders: deviceTimeZoneHeaders,
  tokenProvider: {
    getAccessToken: () => null,
    onAuthenticationFailed: redirectToLogin,
  },
});

const listKey = (namespace: string) => `${namespace}.list`;
const lastListKey = new Map<string, string>();
let flushing = false;

export async function runRawApiCall(path: string, args: readonly unknown[]): Promise<unknown> {
  const segments = path.split('.');
  const method = segments.pop();
  let group: unknown = rawClient;
  for (const segment of segments) {
    group = group && typeof group === 'object'
      ? (group as Record<string, unknown>)[segment]
      : undefined;
  }
  if (!method || !group || typeof group !== 'object' || typeof (group as Record<string, unknown>)[method] !== 'function') {
    throw new Error(`Unknown queued API method: ${path}`);
  }
  const invoke = (group as Record<string, (...values: unknown[]) => Promise<unknown>>)[method].bind(group);
  const resolveArgument = async (value: unknown): Promise<unknown> => {
    if (typeof value === 'string') return (await resolvePendingId(value)) ?? value;
    if (Array.isArray(value)) return Promise.all(value.map(resolveArgument));
    if (value && typeof value === 'object') {
      const entries = await Promise.all(Object.entries(value).map(async ([key, nested]) => [key, await resolveArgument(nested)] as const));
      return Object.fromEntries(entries);
    }
    return value;
  };
  const replayArgs = await Promise.all(args.map(resolveArgument));
  return invoke(...replayArgs);
}

async function runQueued(path: string, args: readonly unknown[]): Promise<unknown> {
  return runRawApiCall(path, args);
}

async function flushPendingWrites(): Promise<void> {
  if (flushing || typeof navigator !== 'undefined' && !navigator.onLine) return;
  flushing = true;
  try { await flushQueue(runQueued); } finally { flushing = false; }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { void flushPendingWrites(); });
}

function optimisticCreate(namespace: string, input: Record<string, unknown>) {
  const base = {
    id: `pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    __pending: true,
  };
  switch (namespace) {
    case 'tasks': return { ...base, title: String(input.title ?? ''), description: input.description ?? null, status: input.status ?? 'TODO', priority: input.priority ?? 'P3_MEDIUM', dueDate: input.dueDate ?? null };
    case 'notes': return {
      ...base,
      title: String(input.title ?? ''),
      content: String(input.content ?? ''),
      tags: input.tags ?? [],
      projectId: input.projectId ?? null,
      goalId: input.goalId ?? null,
      taskId: input.taskId ?? null,
      habitDefinitionId: input.habitDefinitionId ?? null,
      isPinned: Boolean(input.isPinned),
      isArchived: false,
    };
    case 'projects': return { ...base, name: String(input.name ?? ''), description: input.description ?? null, status: input.status ?? 'PLANNING', milestones: [], progressPercentage: 0 };
    case 'goals': return { ...base, title: String(input.title ?? ''), description: input.description ?? null, status: 'ACTIVE', currentValue: 0, targetValue: input.targetValue ?? 0, progressPercentage: 0 };
    case 'habits': return { ...base, title: String(input.title ?? ''), type: input.type ?? 'POSITIVE', isActive: true };
    default: return { ...base, ...input };
  }
}

function withOfflineSupport(client: LifeOsApiClient): LifeOsApiClient {
  const wrap = (namespace: string, method: string, call: (...values: unknown[]) => Promise<unknown>) => {
    const path = `${namespace}.${method}`;
    const read = isReadCall(path);
    return async (...args: unknown[]): Promise<unknown> => {
      const resolvedId = !read && typeof args[0] === 'string'
        ? await resolvePendingId(args[0])
        : null;
      const effectiveArgs = resolvedId ? [resolvedId, ...args.slice(1)] : args;
      const key = cacheKeyFor(path, effectiveArgs);
      if (read) {
        try {
          const result = await call(...effectiveArgs);
          await writeCache(key, result);
          if (method === 'list') {
            lastListKey.set(namespace, key);
            await writeCache(listKey(namespace), result);
          }
          markServedFromCache(path, false);
          void flushPendingWrites();
          return result;
        } catch (error) {
          let cached: unknown = (await readCache(key)) ?? (method === 'list' ? await readCache(listKey(namespace)) : null);
          if (cached === null && method === 'get' && typeof effectiveArgs[0] === 'string') {
            const cachedRows = await readCache<unknown[]>(listKey(namespace));
            cached = Array.isArray(cachedRows)
              ? cachedRows.find((row) => (row as { id?: string } | null)?.id === effectiveArgs[0]) ?? null
              : null;
          }
          if (cached !== null) {
            const cachedAt = (await readCacheAt(key)) ?? (await readCacheAt(listKey(namespace)));
            markServedFromCache(path, true, cachedAt);
            return cached;
          }
          throw error;
        }
      }
      try {
        const result = await call(...effectiveArgs);
        void flushPendingWrites();
        return result;
      } catch (error) {
        if (!isOfflineError(error)) throw error;
        const input = effectiveArgs[0] && typeof effectiveArgs[0] === 'object'
          ? effectiveArgs[0] as Record<string, unknown>
          : {};
        const affects = [
          listKey(namespace),
          ...(lastListKey.has(namespace) ? [lastListKey.get(namespace)!] : []),
          ...(typeof effectiveArgs[0] === 'string'
            ? [cacheKeyFor(`${namespace}.get`, [effectiveArgs[0]])]
            : []),
        ];
        if (method === 'create' || method === 'set') {
          const optimistic = optimisticCreate(namespace, input);
          await addToCachedList(listKey(namespace), optimistic);
          const recent = lastListKey.get(namespace);
          if (recent) await addToCachedList(recent, optimistic);
          await enqueueWrite({ path, args: effectiveArgs, affects, optimisticId: String(optimistic.id) });
          return optimistic;
        }
        await enqueueWrite({ path, args: effectiveArgs, affects });
        return { ...input, __pending: true };
      }
    };
  };

  const wrapGroup = (namespace: string, group: Record<string, unknown>): Record<string, unknown> => {
    const wrappedGroup: Record<string, unknown> = {};
    for (const key of Object.keys(group)) {
      const value = group[key];
      if (typeof value === 'function') {
        wrappedGroup[key] = wrap(namespace, key, (value as (...values: unknown[]) => Promise<unknown>).bind(group));
      } else if (value && typeof value === 'object' && !Array.isArray(value)) {
        wrappedGroup[key] = wrapGroup(`${namespace}.${key}`, value as Record<string, unknown>);
      } else {
        wrappedGroup[key] = value;
      }
    }
    return wrappedGroup;
  };

  const wrapped = Object.create(Object.getPrototypeOf(client)) as Record<string, unknown>;
  for (const namespace of Object.keys(client)) {
    const group = (client as unknown as Record<string, unknown>)[namespace];
    wrapped[namespace] = group && typeof group === 'object' && !Array.isArray(group)
      ? wrapGroup(namespace, group as Record<string, unknown>)
      : group;
  }
  return wrapped as unknown as LifeOsApiClient;
}

export const apiClient = withOfflineSupport(rawClient);
export { LifeOsApiClient };
