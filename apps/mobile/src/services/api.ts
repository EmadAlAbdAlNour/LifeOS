// Life OS Mobile — API Client Configuration
// Standards: NFR-SEC-002, NFR-ERR-001, FR-DATA-002

import { LifeOsApiClient, TokenProvider } from '@lifeos/api-client';
import { storage } from './storage';
import { deviceTimeZoneHeaders } from '../lib/device-timezone';
import {
  addToCachedList,
  cacheKeyFor,
  enqueueWrite,
  flushQueue,
  isOfflineError,
  isReadCall,
  markServedFromCache,
  pendingWrites,
  readCache,
  writeCache,
} from './offline';

export const getBaseUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  // Production standalone release defaults to live Vercel backend
  if (typeof __DEV__ !== 'undefined' && !__DEV__) {
    return 'https://emad-lifeos.vercel.app';
  }
  // Standard Android Emulator maps host localhost to 10.0.2.2
  return 'http://10.0.2.2:3000';
};

// A session that has definitively ended has to take the app back to the
// sign-in screen. Only the client sees the 401, so it publishes the fact and
// the auth provider decides what that means for the app.
type AuthFailureListener = () => void;
const authFailureListeners = new Set<AuthFailureListener>();

/** Notified when the server has definitively rejected the session. */
export function onAuthFailure(listener: AuthFailureListener): () => void {
  authFailureListeners.add(listener);
  return () => {
    authFailureListeners.delete(listener);
  };
}

export const mobileTokenProvider: TokenProvider = {
  getAccessToken: async () => {
    return storage.getAccessToken();
  },
  getRefreshToken: async () => {
    return storage.getRefreshToken();
  },
  onTokensRefreshed: async ({ accessToken, refreshToken }) => {
    await storage.setAccessToken(accessToken);
    if (refreshToken) {
      await storage.setRefreshToken(refreshToken);
    }
  },
  onAuthenticationFailed: async () => {
    await storage.clearAuthTokens();
    authFailureListeners.forEach((listener) => {
      try {
        listener();
      } catch {
        // A listener that throws is not a reason to keep a dead session.
      }
    });
  },
};

const rawClient = new LifeOsApiClient({
  baseUrl: getBaseUrl(),
  tokenProvider: mobileTokenProvider,
  defaultHeaders: {
    'X-Client-Platform': 'mobile-android',
  },
  // "Today", due dates and the receipt's countdown are the phone's day, so every
  // call says which zone the phone is in.
  dynamicHeaders: deviceTimeZoneHeaders,
});


// ---------------------------------------------------------------------------
// Offline behaviour
//
// Every screen used to paint nothing until its request came back, and a write
// made with no connection was lost. The client is wrapped once here rather than
// in nine screens: reads are served from the last successful response and
// refreshed behind it, writes that cannot reach the server are queued and
// replayed in order.
// ---------------------------------------------------------------------------

// A cached copy of the last successful list for a namespace, whatever its filter.
const listKey = (namespace: string) => `${namespace}.list`;

/** The exact key the last list call used, so a pending item lands where the screen reads. */
const lastListKey = new Map<string, string>();

function skeletonFor(namespace: string, input: Record<string, unknown>): Record<string, unknown> {
  const id = `pending-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const base = {
    id,
    userId: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    __pending: true,
  };
  switch (namespace) {
    case 'tasks':
      return { ...base, title: String(input.title ?? ''), description: null, status: 'TODO', priority: input.priority ?? 'P3_MEDIUM', dueDate: input.dueDate ?? null, projectId: null, goalId: null, checklist: [] };
    case 'notes':
      return { ...base, title: String(input.title ?? ''), content: String(input.content ?? ''), tags: input.tags ?? [], isPinned: false, isArchived: false };
    case 'projects':
      return { ...base, name: String(input.name ?? ''), description: null, status: input.status ?? 'PLANNING', targetDate: null, milestones: [], progressPercentage: 0, taskCounts: { total: 0, completed: 0 } };
    case 'goals':
      return { ...base, title: String(input.title ?? ''), description: null, category: null, metricType: input.metricType ?? 'NUMERIC', status: 'ACTIVE', startValue: 0, currentValue: 0, targetValue: input.targetValue ?? 0, progressPercentage: 0, milestones: [] };
    case 'habits':
      return { ...base, title: String(input.title ?? ''), type: input.type ?? 'POSITIVE', isActive: true };
    default:
      return base;
  }
}

function offlineClient(client: LifeOsApiClient): LifeOsApiClient {
  const runner = async (path: string, args: readonly unknown[]) => {
    const [namespace, method] = path.split('.');
    const target = (client as unknown as Record<string, Record<string, (...a: unknown[]) => Promise<unknown>>>)[namespace];
    await target[method](...args);
  };

  let flushing = false;
  const maybeFlush = () => {
    if (flushing) return;
    flushing = true;
    flushQueue(runner)
      .catch(() => undefined)
      .finally(() => {
        flushing = false;
      });
  };

  // Anything that reaches the server is also the moment the queue can move.
  if (typeof setInterval === 'function') {
    setInterval(() => {
      pendingWrites()
        .then((queue) => {
          if (queue.length > 0) maybeFlush();
        })
        .catch(() => undefined);
    }, 15000);
  }

  const wrapMethod = (namespace: string, method: string, call: (...a: unknown[]) => Promise<unknown>) => {
    const path = `${namespace}.${method}`;
    const isRead = isReadCall(path);

    return async (...args: unknown[]): Promise<unknown> => {
      const exactKey = cacheKeyFor(path, args);
      if (isRead) {
        try {
          const result = await call(...args);
          await writeCache(exactKey, result);
          if (method === 'list') {
            lastListKey.set(namespace, exactKey);
            await writeCache(listKey(namespace), result);
          }
          markServedFromCache(path, false);
          maybeFlush();
          return result;
        } catch (error) {
          const cached =
            (await readCache(exactKey)) ??
            (method === 'list' ? await readCache(listKey(namespace)) : null);
          if (cached !== null) {
            markServedFromCache(path, true);
            return cached;
          }
          // Nothing cached to fall back on. The caller gets the failure, so the
          // screen can say what happened. It must never get a made-up answer:
          // an object shaped like data that isn't data renders as a broken
          // screen or, worse, as "you have nothing".
          throw error;
        }
      }

      try {
        const result = await call(...args);
        maybeFlush();
        return result;
      } catch (error) {
        if (!isOfflineError(error)) throw error;
        const input = (args[0] ?? {}) as Record<string, unknown>;
        const affects = [listKey(namespace)];
        if (method === 'create') {
          const optimistic = skeletonFor(namespace, input);
          await addToCachedList(listKey(namespace), optimistic);
          // The screen reads the list it last asked for, which is a narrower
          // key than the namespace one: put the pending item where that read
          // will find it.
          const recent = lastListKey.get(namespace);
          if (recent) await addToCachedList(recent, optimistic);
          await enqueueWrite({ path, args, affects, optimisticId: String(optimistic.id) });
          return optimistic;
        }
        await enqueueWrite({ path, args, affects });
        return input;
      }
    };
  };

  // A plain object of wrapped functions, not a Proxy: a Proxy returns a fresh
  // wrapper on every property read, which quietly defeats vi.spyOn and any
  // other code that replaces a method. Own enumerable properties keep both
  // working.
  const wrapped = Object.create(Object.getPrototypeOf(client)) as Record<string, unknown>;
  for (const namespace of Object.keys(client)) {
    const group = (client as unknown as Record<string, unknown>)[namespace];
    if (!group || typeof group !== 'object') {
      wrapped[namespace] = group;
      continue;
    }
    const wrappedGroup: Record<string, unknown> = {};
    for (const key of Object.keys(group)) {
      const value = (group as Record<string, unknown>)[key];
      wrappedGroup[key] =
        typeof value === 'function'
          ? wrapMethod(namespace, key, (value as (...a: unknown[]) => Promise<unknown>).bind(group))
          : value;
    }
    wrapped[namespace] = wrappedGroup;
  }
  return wrapped as unknown as LifeOsApiClient;
}

// Everything imports apiClient: it is the wrapped client, so no screen has to
// know whether it is talking to the network or to the cache.
export const apiClient = offlineClient(rawClient);
