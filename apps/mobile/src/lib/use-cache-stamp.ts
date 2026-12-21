// Life OS Mobile — when the numbers on this screen were taken
// Standards: NFR-ERR-001
//
// The API layer answers from its cache when a read fails, so a screen can be
// showing a copy that is minutes or days old without ever seeing an error. It
// records which answer it served; this hook turns that into the time to print.

import { useEffect, useState } from 'react';
import { cacheKeyFor, readCacheAt, wasServedFromCache } from '../services/offline';

export function useCacheStamp(path: string, trigger: unknown): string | null {
  const [cachedAt, setCachedAt] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (!wasServedFromCache(path)) {
      setCachedAt(null);
      return () => {
        alive = false;
      };
    }
    void readCacheAt(cacheKeyFor(path, [])).then((at) => {
      if (alive) setCachedAt(at);
    });
    return () => {
      alive = false;
    };
  }, [path, trigger]);

  return cachedAt;
}
