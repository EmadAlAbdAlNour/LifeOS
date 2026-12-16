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
import { formatNumber, millisecondsUntil } from '@/lib/i18n/format-duration';
import { displayText } from '@/lib/text';
import { getLocalTimeString } from '@/lib/timezone';
import { apiClient } from '@/lib/api';
import {
  ClosingReceipt,
  ReceiptSheet,
  SegmentedProgress,
} from '@/components/receipt/receipt-sheet';
import { WeekStrip } from '@/components/receipt/week-strip';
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
  // Stamping with work still open asks first: the app must not write a record
  // that says the day is closed over lines the person did not finish.
  const [confirmStamp, setConfirmStamp] = useState(false);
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

  const requestStamp = () => {
    const open = receipt ? receipt.totalCount - receipt.closedCount : 0;
    if (open > 0) {
      setConfirmStamp(true);
      return;
    }
    void handleStamp();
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
  const openCount = receipt.totalCount - receipt.closedCount;
  const overdueCount = snapshot?.overdueTasks.length ?? 0;

  // One question: what do I do now? The first open line is the answer, and it
  // gets the only filled button on the screen. Everything else is context.
  const nextLine = receipt.lines.find((line) => !line.isDone) ?? null;
  const isDayEmpty = receipt.lines.length === 0;
  // The slip prints every line except the one the hero carries, so the count
  // beside it and the segments under it describe exactly what is printed.
  const slipLines = nextLine ? receipt.lines.filter((line) => line.id !== nextLine.id) : receipt.lines;
  const slipClosed = slipLines.filter((line) => line.isDone).length;
  const nowClock = getLocalTimeString(receipt.timezone, now);
  const minutesToDue = (dueTime: string): number => {
    const [dueHour, dueMinute] = dueTime.split(':').map(Number);
    const [nowHour, nowMinute] = nowClock.split(':').map(Number);
    return dueHour * 60 + dueMinute - (nowHour * 60 + nowMinute);
  };
  const goalFraction = (goal: { currentValue: number | null; targetValue: number | null; progressPercentage: number }): string =>
    goal.currentValue !== null && goal.targetValue !== null
      ? `${formatNumber(goal.currentValue, locale, { grouping: true })} / ${formatNumber(goal.targetValue, locale, { grouping: true })}`
      : `${formatNumber(goal.progressPercentage, locale)}%`;
  const nextIsSoon =
    nextLine?.dueTime != null && !nextLine.isLate && minutesToDue(nextLine.dueTime) >= 0 && minutesToDue(nextLine.dueTime) <= 120;

  return (
    <div className="receipt-page">
      <div className="receipt-page-inner receipt-page-inner--narrow">
        <h1 className="sr-only">{t('receipt.title')}</h1>

        {/* One focal point: the thing to do now, with the only filled button
            on the screen. Everything below it is context. */}
        {receipt.isClosed ? (
          <section className="home-hero home-hero--closed" aria-label={t('home.nextUp')}>
            <span className="home-hero-label">{t('receipt.stamped')}</span>
            <span className="home-hero-title">{t('home.nothingOpen')}</span>
          </section>
        ) : isDayEmpty ? (
          <section className="home-hero" aria-label={t('home.emptyTitle')}>
            <span className="home-hero-label">{t('home.nextUp')}</span>
            <span className="home-hero-title">{t('home.emptyTitle')}</span>
            <p className="home-hero-body">{t('home.emptyBody')}</p>
            <div className="home-hero-actions">
              <button type="button" className="home-hero-primary" onClick={() => setQuickAdd('task')}>
                {t('home.addFirstTask')}
              </button>
              <a className="home-hero-link" href="/habits">
                {t('home.addFirstHabit')}
              </a>
            </div>
          </section>
        ) : nextLine ? (
          <section className="home-hero" aria-label={t('home.nextUp')}>
            {/* Where this task is heading. Context, not a heading: muted, one
                line, no accent. Absent when the project carries no goal. */}
            {nextLine.goal ? (
              <div className="home-hero-goal">
                <span className="home-hero-goal-name">{displayText(nextLine.goal.title)}</span>
                <span className="home-hero-goal-progress">
                  <span
                    className="home-hero-goal-bar"
                    role="progressbar"
                    aria-label={nextLine.goal.title}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={nextLine.goal.progressPercentage}
                  >
                    <span
                      className="home-hero-goal-fill"
                      style={{ width: `${Math.min(100, Math.max(0, nextLine.goal.progressPercentage))}%` }}
                    />
                  </span>
                  <bdi className="home-hero-goal-fraction receipt-numeric">{goalFraction(nextLine.goal)}</bdi>
                </span>
              </div>
            ) : null}
            <span className="home-hero-label">{t('home.nextUp')}</span>
            <span className="home-hero-title">{displayText(nextLine.title)}</span>
            <span className="home-hero-meta">
              {nextLine.projectName ? <span>{nextLine.projectName}</span> : null}
              {nextLine.dueTime ? <span className="receipt-numeric">{nextLine.dueTime}</span> : null}
              {nextLine.isLate ? (
                <span className="home-chip home-chip--late">{t('home.chipLate')}</span>
              ) : nextIsSoon ? (
                <span className="home-chip home-chip--soon">{t('home.chipSoon')}</span>
              ) : null}
            </span>
            <div className="home-hero-actions">
              <button
                type="button"
                className="home-hero-primary"
                disabled={busyLineId === nextLine.id}
                onClick={() => void handleToggleLine(nextLine)}
              >
                {nextLine.kind === 'HABIT' ? t('home.markHabit') : t('home.markDone')}
              </button>
              <a className="home-hero-link" href="/tasks">
                {t('home.allTasks')}
              </a>
            </div>
          </section>
        ) : (
          <section className="home-hero" aria-label={t('home.nextUp')}>
            <span className="home-hero-label">{t('receipt.tallyDone')}</span>
            <span className="home-hero-title">{t('home.nothingOpen')}</span>
            <div className="home-hero-actions">
              <button
                type="button"
                className="home-hero-primary"
                onClick={() => void handleStamp()}
                disabled={isStamping}
              >
                {t('receipt.stampAction')}
              </button>
              <a className="home-hero-link" href="/review">
                {t('receipt.viewReview')}
              </a>
            </div>
          </section>
        )}

        {!receipt.isClosed && !isDayEmpty ? (
          <div className="home-meta">
            <span className="home-meta-count">
              {t('receipt.closedCount', { closed: slipClosed, total: slipLines.length })}
            </span>
          </div>
        ) : null}

        {!receipt.isClosed && !isDayEmpty ? (
          <SegmentedProgress closed={slipClosed} total={slipLines.length} />
        ) : null}

        {overdueCount > 0 ? (
          <div className="receipt-overdue">
            <span>
              {t('home.overdueTasks')} · {formatNumber(overdueCount, locale)}
            </span>
            <a href="/tasks">{t('nav.tasks')}</a>
          </div>
        ) : null}

        {receipt.isClosed ? (
          <>
            <ClosingReceipt receipt={receipt} onReopen={handleReopen} busy={isStamping} />
            <WeekStrip week={receipt.week} />
          </>
        ) : (
          <>
            {isDayEmpty ? null : (
              <ReceiptSheet
                receipt={receipt}
                onToggleLine={handleToggleLine}
                busyLineId={busyLineId}
                lines={slipLines}
              />
            )}

            {/* Under the slip's foot row and above the stamp: the page reads
                now, today, then the week. */}
            <WeekStrip week={receipt.week} />

            {confirmStamp ? (
              <div className="receipt-confirm" role="group" aria-label={t('receipt.confirmTitle')}>
                <p className="receipt-confirm-text">
                  {t('receipt.confirmBody', { count: openCount })}
                </p>
                <div className="receipt-confirm-actions">
                  <button
                    type="button"
                    className="receipt-confirm-close"
                    disabled={isStamping}
                    onClick={() => {
                      setConfirmStamp(false);
                      void handleStamp();
                    }}
                  >
                    {t('receipt.confirmAction')}
                  </button>
                  <button
                    type="button"
                    className="receipt-confirm-safe"
                    onClick={() => setConfirmStamp(false)}
                  >
                    {t('receipt.confirmCancel')}
                  </button>
                </div>
              </div>
            ) : null}

            {isDayEmpty ? null : (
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
                  onClick={requestStamp}
                  disabled={isStamping}
                >
                  <span className="receipt-stamp-button-label">{t('receipt.stampAction')}</span>
                  <span className="receipt-stamp-button-hint">
                    {t('receipt.stampHint', { count: openCount })}
                  </span>
                </button>
              </div>
            )}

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
