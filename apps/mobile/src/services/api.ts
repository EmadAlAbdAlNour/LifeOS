// Life OS Mobile — API Client Configuration
// Standards: NFR-SEC-002, NFR-ERR-001, FR-DATA-002

import { LifeOsApiClient, TokenProvider } from '@lifeos/api-client';
import { storage } from './storage';
import { deviceTimeZoneHeaders } from '../lib/device-timezone';
import type {
  AreaOverview,
  CalendarResponse,
  CreateAreaInput,
  EntityOptionsResponse,
  InboxProcessInput,
  InboxResponse,
  LifeArea,
  OrganizeResponse,
  PickerType,
  RelatedResponse,
  SearchGroupedResponse,
  UpdateAreaInput,
} from '../lib/connected';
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
// Connected LifeOS endpoints
//
// The shared client gains these methods from the coordinator; until then the
// mobile app calls the frozen-spec routes through the client's own request
// helpers, in one namespace the offline wrapper below treats like every
// other: reads cache, writes queue. If the shared client later ships the
// same namespace, this local one is the only thing to delete.
// ---------------------------------------------------------------------------

export interface ConnectedApi {
  listAreas(includeArchived?: boolean): Promise<LifeArea[]>;
  getArea(id: string): Promise<LifeArea>;
  createArea(input: CreateAreaInput): Promise<LifeArea>;
  updateArea(id: string, input: UpdateAreaInput): Promise<LifeArea>;
  deleteArea(id: string, hard?: boolean): Promise<{ deleted: true }>;
  areaOverview(id: string): Promise<AreaOverview>;
  getRelated(entityPlural: string, id: string, limit?: number): Promise<RelatedResponse>;
  listInbox(): Promise<InboxResponse>;
  processInbox(input: InboxProcessInput): Promise<unknown>;
  searchGrouped(query: string, perType?: number): Promise<SearchGroupedResponse>;
  searchRecent(): Promise<{ items: SearchGroupedResponse['groups'][number]['items'] }>;
  organizeSuggestions(): Promise<OrganizeResponse>;
  dismissSuggestion(input: { ruleId: string; entityType: string; entityId: string }): Promise<unknown>;
  undismissSuggestion(input: { ruleId: string; entityType: string; entityId: string }): Promise<unknown>;
  getCalendar(from: string, to: string): Promise<CalendarResponse>;
  entityOptions(type: PickerType, query?: string, page?: number, limit?: number): Promise<EntityOptionsResponse>;
  updateGoalMilestone(
    goalId: string,
    milestoneId: string,
    input: { title?: string; targetDate?: string | null; targetValue?: number | null; isCompleted?: boolean; order?: number }
  ): Promise<unknown>;
  deleteGoalMilestone(goalId: string, milestoneId: string): Promise<{ deleted: true }>;
}

// The shared client ships the connected endpoints nested
// (connected.areas.list, connected.inbox.process, search.query, ...). The
// screens use one flat shape; this adapter is that shape over the client's
// own methods, so auth, refresh and the offline wrapper all apply.
const shared = rawClient as unknown as {
  connected: {
    areas: {
      list(includeArchived?: boolean): Promise<LifeArea[]>;
      create(input: CreateAreaInput): Promise<LifeArea>;
      update(id: string, input: UpdateAreaInput): Promise<LifeArea>;
      delete(id: string, hard?: boolean): Promise<unknown>;
      overview(id: string): Promise<AreaOverview>;
    };
    related(type: string, id: string, limit?: number): Promise<RelatedResponse>;
    inbox: {
      list(): Promise<InboxResponse>;
      process(input: InboxProcessInput): Promise<unknown>;
    };
    organize: {
      suggestions(): Promise<OrganizeResponse>;
      dismiss(input: { ruleId: string; entityType: string; entityId: string }): Promise<unknown>;
      undismiss(input: { ruleId: string; entityType: string; entityId: string }): Promise<unknown>;
    };
    calendar(from: string, to: string): Promise<CalendarResponse>;
    entityOptions(type: string, q?: string, page?: number, limit?: number): Promise<EntityOptionsResponse>;
  };
  search: {
    query(term: string, perType?: number): Promise<SearchGroupedResponse>;
    recent(limit?: number): Promise<{ items: SearchGroupedResponse['groups'][number]['items'] }>;
  };
  goals: {
    updateMilestone(goalId: string, milestoneId: string, input: unknown): Promise<unknown>;
    deleteMilestone(goalId: string, milestoneId: string): Promise<{ deleted: true }>;
  };
};

const SINGULAR: Record<string, string> = {
  tasks: 'task',
  projects: 'project',
  goals: 'goal',
  habits: 'habit',
  notes: 'note',
};

const connectedApi: ConnectedApi = {
  listAreas: (includeArchived) => shared.connected.areas.list(includeArchived),
  getArea: (id) => rawClient.get<LifeArea>(`/api/life-areas/${id}`),
  createArea: (input) => shared.connected.areas.create(input),
  updateArea: (id, input) => shared.connected.areas.update(id, input),
  deleteArea: (id, hard) =>
    shared.connected.areas.delete(id, hard) as Promise<{ deleted: true }>,
  areaOverview: (id) => shared.connected.areas.overview(id),
  getRelated: (entityPlural, id, limit = 10) =>
    shared.connected.related(SINGULAR[entityPlural] ?? entityPlural, id, limit),
  listInbox: () => shared.connected.inbox.list(),
  processInbox: (input) => shared.connected.inbox.process(input),
  searchGrouped: (query, perType = 6) => shared.search.query(query, perType),
  searchRecent: () => shared.search.recent(),
  organizeSuggestions: () => shared.connected.organize.suggestions(),
  dismissSuggestion: (input) => shared.connected.organize.dismiss(input),
  undismissSuggestion: (input) => shared.connected.organize.undismiss(input),
  getCalendar: (from, to) => shared.connected.calendar(from, to),
  entityOptions: (type, query, page = 1, limit = 20) =>
    shared.connected.entityOptions(type, query || undefined, page, limit),
  updateGoalMilestone: (goalId, milestoneId, input) =>
    shared.goals.updateMilestone(goalId, milestoneId, input),
  deleteGoalMilestone: (goalId, milestoneId) =>
    shared.goals.deleteMilestone(goalId, milestoneId),
};

(rawClient as unknown as Record<string, unknown>).connected = connectedApi;

// ---------------------------------------------------------------------------
// Offline behaviour
//
// Every screen used to paint nothing until its request came back, and a write
// made with no connection was lost. The client is wrapped once here rather than
// in nine screens: reads are served from the last successful response and
// refreshed behind it, writes that cannot reach the server are queued and
// replayed in order.
// ---------------------------------------------------------------------------

// A cached copy of the last successful list for one collection, whatever its
// filter. The collection is the path up to the method, so nested groups
// (finances.transactions, finances.savingsTargets) never share a list, and
// list-like reads with their own names (connected.listAreas,
// connected.listInbox) keep separate copies too.
const listKeyFor = (path: string): string => {
  const method = path.split('.').pop() ?? '';
  if (method !== 'list') return path;
  return `${path.split('.').slice(0, -1).join('.')}.list`;
};

/** The list a write to this path changes. */
const affectedListKey = (path: string): string => {
  if (path === 'connected.createArea' || path === 'connected.updateArea' || path === 'connected.deleteArea') {
    return 'connected.listAreas';
  }
  return `${path.split('.').slice(0, -1).join('.')}.list`;
};

/** The exact key the last list call used, so a pending item lands where the screen reads. */
const lastListKey = new Map<string, string>();

function skeletonFor(path: string, input: Record<string, unknown>): Record<string, unknown> {
  const id = `pending-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const base = {
    id,
    userId: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    __pending: true,
  };
  const namespace = path.split('.')[0];
  // Relationship fields survive the pending copy exactly as chosen: dropping
  // one here would show the record unlinked until the queue replayed.
  const links = {
    areaId: input.areaId ?? null,
    area: null,
    goalId: input.goalId ?? null,
    goal: null,
    projectId: input.projectId ?? null,
    project: null,
    inboxAt: input.inInbox ? new Date().toISOString() : null,
  };
  switch (namespace) {
    case 'tasks':
      return { ...base, ...links, title: String(input.title ?? ''), description: input.description ?? null, status: 'TODO', priority: input.priority ?? 'P3_MEDIUM', dueDate: input.dueDate ?? null, checklist: [] };
    case 'notes':
      return { ...base, ...links, title: String(input.title ?? ''), content: String(input.content ?? ''), tags: input.tags ?? [], isPinned: false, isArchived: false, taskId: input.taskId ?? null, habitDefinitionId: input.habitDefinitionId ?? null, parentType: input.parentType ?? null };
    case 'projects':
      return { ...base, ...links, name: String(input.name ?? ''), description: input.description ?? null, status: input.status ?? 'PLANNING', targetDate: input.targetDate ?? null, milestones: [], progressPercentage: 0, taskCounts: { total: 0, completed: 0 }, spendByCurrency: [] };
    case 'goals':
      return { ...base, ...links, title: String(input.title ?? ''), description: input.description ?? null, category: input.category ?? null, metricType: input.metricType ?? 'NUMERIC', status: 'ACTIVE', startValue: 0, currentValue: 0, targetValue: input.targetValue ?? 0, progressPercentage: 0, milestones: [], linkedHabits: [] };
    case 'habits':
      return { ...base, ...links, title: String(input.title ?? ''), type: input.type ?? 'POSITIVE', isActive: true, isArchived: false, isPaused: false, replacementHabitId: input.replacementHabitId ?? null };
    case 'connected':
      return { ...base, name: String(input.name ?? ''), colorTag: input.colorTag ?? null, iconTag: input.iconTag ?? null, sortOrder: input.sortOrder ?? 0, isArchived: false };
    case 'finances':
      if (path.includes('savingsTargets')) {
        return { ...base, ...links, title: String(input.title ?? ''), currency: input.currency ?? 'USD', targetAmount: String(input.targetAmount ?? '0.00'), currentAmount: String(input.currentAmount ?? '0.00'), targetDate: input.targetDate ?? null };
      }
      return { ...base, ...links, amount: String(input.amount ?? '0.00'), currency: input.currency ?? 'USD', type: input.type ?? 'EXPENSE', categoryId: input.categoryId ?? '', description: input.description ?? null, date: input.date ?? new Date().toISOString().slice(0, 10) };
    default:
      return base;
  }
}

function offlineClient(client: LifeOsApiClient): LifeOsApiClient {
  const runner = async (path: string, args: readonly unknown[]) => {
    const parts = path.split('.');
    let target: unknown = client;
    for (const part of parts.slice(0, -1)) {
      target = (target as Record<string, unknown>)[part];
    }
    const method = parts[parts.length - 1];
    await (target as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args);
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

  const wrapMethod = (path: string, call: (...a: unknown[]) => Promise<unknown>) => {
    const method = path.split('.').pop() ?? '';
    const isRead = isReadCall(path);
    const isList = method === 'list' || method.startsWith('list');
    const isCreate = method === 'create' || method === 'createArea';

    return async (...args: unknown[]): Promise<unknown> => {
      const exactKey = cacheKeyFor(path, args);
      if (isRead) {
        try {
          const result = await call(...args);
          await writeCache(exactKey, result);
          if (isList) {
            lastListKey.set(listKeyFor(path), exactKey);
            await writeCache(listKeyFor(path), result);
          }
          markServedFromCache(path, false);
          maybeFlush();
          return result;
        } catch (error) {
          const cached =
            (await readCache(exactKey)) ??
            (isList ? await readCache(listKeyFor(path)) : null);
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
        const affects = [affectedListKey(path)];
        if (isCreate) {
          const optimistic = skeletonFor(path, input);
          await addToCachedList(affectedListKey(path), optimistic);
          // The screen reads the list it last asked for, which is a narrower
          // key than the namespace one: put the pending item where that read
          // will find it.
          const recent = lastListKey.get(affectedListKey(path));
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
  // working. Nested groups (finances.transactions and friends) wrap
  // recursively, so a transaction made offline queues with its project link
  // instead of vanishing.
  const wrapGroup = (group: Record<string, unknown>, prefix: string): Record<string, unknown> => {
    const wrappedGroup: Record<string, unknown> = {};
    for (const key of Object.keys(group)) {
      const value = group[key];
      const path = prefix ? `${prefix}.${key}` : key;
      if (typeof value === 'function') {
        wrappedGroup[key] = wrapMethod(path, (value as (...a: unknown[]) => Promise<unknown>).bind(group));
      } else if (value && typeof value === 'object') {
        wrappedGroup[key] = wrapGroup(value as Record<string, unknown>, path);
      } else {
        wrappedGroup[key] = value;
      }
    }
    return wrappedGroup;
  };

  // The client's own configuration (token provider, headers) is copied as
  // is: wrapping the token provider would queue a failed token read as a
  // write and hand back a fabricated token.
  const CONFIG_KEYS = new Set([
    'baseUrl',
    'fetchImpl',
    'tokenProvider',
    'defaultHeaders',
    'dynamicHeaders',
    'credentials',
    'timeoutMs',
    'refreshPromise',
  ]);
  const wrapped = Object.create(Object.getPrototypeOf(client)) as Record<string, unknown>;
  for (const namespace of Object.keys(client)) {
    const group = (client as unknown as Record<string, unknown>)[namespace];
    wrapped[namespace] =
      !CONFIG_KEYS.has(namespace) && group && typeof group === 'object'
        ? wrapGroup(group as Record<string, unknown>, namespace)
        : group;
  }
  return wrapped as unknown as LifeOsApiClient;
}

// Everything imports apiClient: it is the wrapped client, so no screen has to
// know whether it is talking to the network or to the cache.
export type MobileApiClient = Omit<LifeOsApiClient, 'connected'> & { connected: ConnectedApi };

export const apiClient = offlineClient(rawClient) as unknown as MobileApiClient;
