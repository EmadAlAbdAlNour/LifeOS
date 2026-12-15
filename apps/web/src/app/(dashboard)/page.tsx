'use client';

// Life OS — Home: the day as a receipt (design direction A)
// Standards: FR-HOME-001..006, NFR-A11Y-002, AGENTS.md §3.2
//
// There is no shift and no start/stop. The receipt exists for the day, fills as
// items are closed, counts down to the end of the day, and can be stamped
// finished at any time with «أنهيت اليوم».

import React, { useCallback, useEffect, useState } from 'react';
import type { DailyPlanningSnapshotDto, DayReceiptDto, ReceiptLineDto } from '@lifeos/contracts';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { formatClock, millisecondsUntil, splitMinutes } from '@/lib/i18n/format-duration';
import { apiClient } from '@/lib/api';
import {
  ClosingReceipt,
  ReceiptSheet,
  SegmentedProgress,
} from '@/components/receipt/receipt-sheet';
import { QuickAddDialogs, type QuickAddKind } from '@/components/receipt/quick-add';
import { useToast } from '@/components/ui/toast';
import { Plus } from 'lucide-react';

export default function HomeReceiptPage() {
  const { t, locale } = useTranslation();
  const { showToast } = useToast();

  const [receipt, setReceipt] = useState<DayReceiptDto | null>(null);
  const [snapshot, setSnapshot] = useState<DailyPlanningSnapshotDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quickAdd, setQuickAdd] = useState<QuickAddKind>(null);
  const [busyLineId, setBusyLineId] = useState<string | null>(null);
  const [isStamping, setIsStamping] = useState(false);

  const load = useCallback(async () => {
    try {
      const [nextReceipt, nextSnapshot] = await Promise.all([
        apiClient.home.getReceipt(),
        apiClient.home.getSnapshot().catch(() => null),
      ]);
      setReceipt(nextReceipt);
      setSnapshot(nextSnapshot);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    let active = true;
    Promise.all([apiClient.home.getReceipt(), apiClient.home.getSnapshot().catch(() => null)])
      .then(([nextReceipt, nextSnapshot]) => {
        if (!active) return;
        setReceipt(nextReceipt);
        setSnapshot(nextSnapshot);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : t('common.error'));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [t]);

  // A receipt is a day: keep the countdown honest across a midnight rollover.
  useEffect(() => {
    const timer = setInterval(() => {
      if (receipt && millisecondsUntil(receipt.dayEndsAt) === 0) void load();
    }, 60_000);
    return () => clearInterval(timer);
  }, [receipt, load]);

  const handleToggleLine = async (line: ReceiptLineDto) => {
    setBusyLineId(line.id);
    try {
      if (line.kind === 'TASK') {
        if (line.isDone) {
          await apiClient.tasks.update(line.id, { status: 'TODO' });
        } else {
          await apiClient.tasks.complete(line.id);
        }
      } else if (!line.isDone) {
        await apiClient.habits.records.create({
          habitDefinitionId: line.id,
          recordType: 'REGULAR_COMPLETION',
        });
      } else {
        showToast({ type: 'info', title: t('habits.recordsLocked') });
        return;
      }
      await load();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyLineId(null);
    }
  };

  const handleStamp = async () => {
    setIsStamping(true);
    try {
      const closed = await apiClient.home.closeDay();
      setReceipt(closed);
      showToast({ type: 'success', title: t('receipt.stampAction') });
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsStamping(false);
    }
  };

  const handleReopen = async () => {
    setIsStamping(true);
    try {
      const reopened = await apiClient.home.reopenDay();
      setReceipt(reopened);
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsStamping(false);
    }
  };

  if (isLoading) {
    return (
      <div className="receipt-page">
        <div className="receipt-page-inner receipt-page-inner--narrow">
          <div className="review-skeleton" />
        </div>
      </div>
    );
  }

  if (error || !receipt) {
    return (
      <div className="receipt-page">
        <div className="receipt-page-inner receipt-page-inner--narrow">
          <p className="review-empty">{error ?? t('common.error')}</p>
          <button type="button" className="receipt-primary-link" onClick={() => void load()}>
            {t('common.retry')}
          </button>
        </div>
      </div>
    );
  }

  const now = new Date();
  const remaining = millisecondsUntil(receipt.dayEndsAt, now);
  const remainingSplit = splitMinutes(Math.ceil(remaining / 60_000));
  const openCount = receipt.totalCount - receipt.closedCount;
  const overdueCount = snapshot?.overdueTasks.length ?? 0;

  return (
    <div className="receipt-page">
      <div className="receipt-page-inner receipt-page-inner--narrow">
        <h1 className="sr-only">{t('receipt.title')}</h1>
        <div className="receipt-topline">
          <span>{formatDate(receipt.date, locale)}</span>
          <span className="receipt-wordmark">LifeOS</span>
        </div>

        <div className="receipt-clock">
          <span className="receipt-clock-time receipt-numeric">
            {formatClock(now, locale, receipt.timezone)}
          </span>
        </div>

        {receipt.isClosed ? (
          <ClosingReceipt receipt={receipt} onReopen={handleReopen} busy={isStamping} />
        ) : (
          <>
            <div className="receipt-count">
              <div className="receipt-count-line">
                <span className="receipt-count-number">{receipt.closedCount}</span>{' '}
                {t('receipt.ofTotal', { total: receipt.totalCount })}
              </div>
              <div className="receipt-count-sub">
                {openCount > 0
                  ? t('receipt.remaining', { count: openCount })
                  : t('receipt.allClosed')}
              </div>
            </div>

            <SegmentedProgress closed={receipt.closedCount} total={receipt.totalCount} />

            {overdueCount > 0 ? (
              <div className="receipt-overdue">
                <span>{t('home.overdueTasks')} · {overdueCount}</span>
                <a href="/tasks">{t('nav.tasks')}</a>
              </div>
            ) : null}

            <ReceiptSheet receipt={receipt} onToggleLine={handleToggleLine} busyLineId={busyLineId} />

            <div className="receipt-actions">
              <button
                type="button"
                className="receipt-add"
                aria-label={t('receipt.quickAdd')}
                onClick={() => setQuickAdd('task')}
              >
                <Plus size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="receipt-stamp-button"
                onClick={() => void handleStamp()}
                disabled={isStamping}
              >
                <span className="receipt-stamp-button-label">{t('receipt.stampAction')}</span>
                <span className="receipt-stamp-button-hint">
                  {t('receipt.stampHint', {
                    count: openCount,
                    time: t('receipt.countdownValue', {
                      hours: remainingSplit.hours,
                      minutes: remainingSplit.minutes,
                    }),
                  })}
                </span>
              </button>
            </div>


            <div className="receipt-quick-actions">
              <button type="button" className="receipt-quick-action" onClick={() => setQuickAdd('task')}>
                <Plus size={14} aria-hidden="true" />
                {t('home.quickTask')}
              </button>
              <button type="button" className="receipt-quick-action" onClick={() => setQuickAdd('note')}>
                <Plus size={14} aria-hidden="true" />
                {t('home.quickNote')}
              </button>
              <button type="button" className="receipt-quick-action" onClick={() => setQuickAdd('transaction')}>
                <Plus size={14} aria-hidden="true" />
                {t('home.quickTransaction')}
              </button>
            </div>
          </>
        )}
      </div>

      <QuickAddDialogs open={quickAdd} onClose={() => setQuickAdd(null)} onSaved={() => void load()} />
    </div>
  );
}
