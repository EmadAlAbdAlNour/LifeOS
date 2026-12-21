'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CloudOff, RefreshCw, Trash2 } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { useOnlineStatus } from '@/lib/browser-store';
import {
  failedWrites,
  getLastCachedAt,
  pendingWrites,
  retryFailedWrite,
  discardFailedWrite,
  type FailedWrite,
} from '@/lib/offline';
import { apiClient } from '@/lib/api';

async function run(path: string, args: readonly unknown[]): Promise<unknown> {
  const [namespace, method] = path.split('.');
  const group = (apiClient as unknown as Record<string, Record<string, (...values: unknown[]) => Promise<unknown>>>)[namespace];
  if (!group || typeof group[method] !== 'function') throw new Error(`Unknown queued API method: ${path}`);
  return group[method](...args);
}

export function OfflineSyncStatus() {
  const { t } = useTranslation();
  const online = useOnlineStatus();
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState<FailedWrite[]>([]);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [queue, rejected] = await Promise.all([pendingWrites(), failedWrites()]);
    setPending(queue.length);
    setFailed(rejected);
    setCachedAt(getLastCachedAt());
  }, []);

  useEffect(() => {
    void refresh();
    const update = () => { void refresh(); };
    window.addEventListener('lifeos:offline-queue-change', update);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('lifeos:offline-queue-change', update);
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, [refresh]);

  if (online && pending === 0 && failed.length === 0 && (online || !cachedAt)) return null;

  return (
    <section
      aria-live="polite"
      className="mx-auto mb-4 w-full max-w-6xl space-y-2 px-4 sm:px-6"
    >
      {!online && cachedAt ? (
        <div className="rounded-xl border border-slate-500/20 bg-slate-500/5 px-3 py-2 text-xs opacity-80">
          {t('offline.cachedData', { time: new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(cachedAt)) })}
        </div>
      ) : null}
      {!online ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">
          <CloudOff size={16} aria-hidden="true" />
          <span>{t('offline.offlineBanner')}</span>
        </div>
      ) : null}
      {pending > 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-blue-500/25 bg-blue-500/10 px-3 py-2 text-sm">
          <RefreshCw size={16} aria-hidden="true" />
          <span>{t('offline.pendingWrites', { count: pending })}</span>
        </div>
      ) : null}
      {failed.map((write) => (
        <div key={write.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-3 text-sm">
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-semibold">{t('offline.writeFailed')}</p>
              <p className="break-words text-xs opacity-80">{write.reason}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={!online || busyId === write.id}
              onClick={() => {
                setBusyId(write.id);
                void retryFailedWrite(write.id, run).finally(() => {
                  setBusyId(null);
                  void refresh();
                });
              }}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border px-3 font-medium disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={14} aria-hidden="true" />{t('common.retry')}
            </button>
            <button
              type="button"
              disabled={busyId === write.id}
              onClick={() => {
                setBusyId(write.id);
                void discardFailedWrite(write.id).finally(() => {
                  setBusyId(null);
                  void refresh();
                });
              }}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border px-3 font-medium disabled:opacity-50"
            >
              <Trash2 size={14} aria-hidden="true" />{t('offline.discard')}
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
