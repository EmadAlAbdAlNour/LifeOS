'use client';

// Life OS Web — browser-only state, read the one safe way
// Standards: NFR-L10N-001, NFR-A11Y-002
//
// The server cannot see localStorage, the network flag, a media query or the
// device's timezone. Reading any of them during the first render makes the
// client paint something the server did not, and React answers with "Hydration
// failed because the server rendered ... didn't match the client", throws the
// tree away and renders again. Three separate bugs came from this one mistake:
// the theme preference, the locale, and the device timezone.
//
// So browser-only state is read here and nowhere else, through
// useSyncExternalStore. The server snapshot is the fallback the server itself
// rendered, so the first client render matches the markup that arrived, and the
// real value takes over in the same commit React uses for any external store.
// Writing goes through the functions here too, so every subscriber hears about
// the change without a second render pass.

import { useCallback, useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

/** One subscription for every browser signal these hooks read. */
export function subscribeBrowser(callback: () => void): () => void {
  listeners.add(callback);
  if (typeof window === 'undefined') {
    return () => {
      listeners.delete(callback);
    };
  }
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onStorage = () => callback();
  window.addEventListener('storage', onStorage);
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  media.addEventListener('change', callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
    media.removeEventListener('change', callback);
  };
}

/**
 * A string kept in localStorage, limited to a known set. `allowed` must be a
 * stable array (a module constant), because it takes part in the snapshot.
 */
export function useStoredString(
  key: string,
  allowed: readonly string[],
  fallback: string
): string {
  const getSnapshot = useCallback(() => {
    if (typeof window === 'undefined') return fallback;
    try {
      const stored = window.localStorage.getItem(key);
      return stored !== null && allowed.includes(stored) ? stored : fallback;
    } catch {
      return fallback;
    }
  }, [key, allowed, fallback]);
  const getServerSnapshot = useCallback(() => fallback, [fallback]);
  return useSyncExternalStore(subscribeBrowser, getSnapshot, getServerSnapshot);
}

/** Store a string for the next load, and tell this page's readers about it. */
export function writeStoredString(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: the choice still holds for this session.
  }
  notify();
}

/** Anything the browser can only answer once it is running. */
export function useBrowserValue<T>(read: () => T, serverValue: T): T {
  const getSnapshot = useCallback(() => read(), [read]);
  const getServerSnapshot = useCallback(() => serverValue, [serverValue]);
  return useSyncExternalStore(subscribeBrowser, getSnapshot, getServerSnapshot);
}

/** Whether the device is online. The server assumes it is. */
export function useOnlineStatus(): boolean {
  const read = useCallback(() => (typeof navigator === 'undefined' ? true : navigator.onLine), []);
  return useBrowserValue(read, true);
}

/** A media query's current answer. The server assumes it does not match. */
export function useMediaQuery(query: string, serverMatches = false): boolean {
  const read = useCallback(() => {
    if (typeof window === 'undefined') return serverMatches;
    return window.matchMedia(query).matches;
  }, [query, serverMatches]);
  return useBrowserValue(read, serverMatches);
}
