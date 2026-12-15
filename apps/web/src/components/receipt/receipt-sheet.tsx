'use client';

// Life OS — The day's receipt (design direction A)
// Standards: FR-HOME-001..006, NFR-A11Y-002, AGENTS.md §3.2 (tokens, both themes)
//
// A paper slip on a dark ground. Lines are struck through when closed, open
// lines carry a dashed circle, and the paper ends with a countdown to the end
// of the day. There is no shift and no start/stop: the receipt exists for the
// day and fills as things get done.

import React, { useEffect, useState } from 'react';
import type { DayReceiptDto, ReceiptLineDto } from '@lifeos/contracts';
import { useTranslation } from '@/lib/i18n';
import { formatClock, formatClockTime, formatNumber, millisecondsUntil, splitMinutes } from '@/lib/i18n/format-duration';
import { displayText } from '@/lib/text';
import { formatDate } from '@/lib/i18n/format-date';
import { Check } from 'lucide-react';

interface ReceiptSheetProps {
  receipt: DayReceiptDto;
  onToggleLine?: (line: ReceiptLineDto) => void;
  busyLineId?: string | null;
  /** The rows to print. The hero's line is not among them, so nothing appears twice. */
  lines?: readonly ReceiptLineDto[];
}

/** "1س 15د" — the countdown to the end of the local day, ticking once a minute. */
export function useCountdown(dayEndsAt: string): number {
  const [remaining, setRemaining] = useState(() => millisecondsUntil(dayEndsAt));

  // Seeded from the server value; the interval keeps it honest without a
  // synchronous setState in the effect body.
  useEffect(() => {
    const timer = setInterval(() => setRemaining(millisecondsUntil(dayEndsAt)), 30_000);
    return () => clearInterval(timer);
  }, [dayEndsAt]);

  return remaining;
}

export function formatCountdown(
  t: (path: string, params?: Record<string, string | number>) => string,
  remainingMs: number
): string {
  const { hours, minutes } = splitMinutes(Math.ceil(remainingMs / 60_000));
  // "١٧ د" rather than "٠ س ١٧ د" in the last hour of the day.
  return hours > 0 ? t('receipt.countdownValue', { hours, minutes }) : t('receipt.countdownMinutes', { minutes });
}

export function SegmentedProgress({ closed, total }: { closed: number; total: number }) {
  const segments = Math.max(total, 1);
  return (
    <ol className="receipt-segments" aria-hidden="true">
      {Array.from({ length: segments }, (_, index) => (
        <li key={index} className="receipt-segment" data-closed={index < closed} />
      ))}
    </ol>
  );
}

export function ReceiptLineRow({
  line,
  onToggle,
  busy,
}: {
  line: ReceiptLineDto;
  onToggle?: (line: ReceiptLineDto) => void;
  busy?: boolean;
}) {
  const { t, locale } = useTranslation();
  const { hours, minutes } = splitMinutes(line.durationMinutes);
  const duration =
    hours > 0 ? t('receipt.countdownValue', { hours, minutes }) : t('receipt.countdownMinutes', { minutes });

  return (
    <li className="receipt-line" data-done={line.isDone} data-kind={line.kind}>
      <span className="receipt-line-duration receipt-numeric">{duration}</span>
      <span className="receipt-line-main">
        {line.kind === 'HABIT' ? <span className="receipt-line-kind">{t('nav.habits')}</span> : null}
        <span className="receipt-line-title" title={line.title}>
          {displayText(line.title)}
        </span>
        {line.projectName ? <span className="receipt-line-meta">{line.projectName}</span> : null}
        {line.dueTime ? (
          <span className="receipt-line-meta receipt-numeric">{formatClockTime(line.dueTime, locale)}</span>
        ) : null}
      </span>
      <button
        type="button"
        className="receipt-check"
        data-done={line.isDone}
        aria-pressed={line.isDone}
        aria-label={line.title}
        disabled={busy}
        onClick={() => onToggle?.(line)}
      >
        <Check size={14} strokeWidth={3} aria-hidden="true" />
      </button>
    </li>
  );
}

export function ReceiptSheet({ receipt, onToggleLine, busyLineId, lines: linesProp }: ReceiptSheetProps) {
  const { t, locale } = useTranslation();
  const remaining = useCountdown(receipt.dayEndsAt);
  const closedAt = receipt.closedAt ? new Date(receipt.closedAt) : null;
  // The tick already re-renders this component every 30s, so the clock in the
  // slip's header stays honest without a second timer.
  const now = new Date(new Date(receipt.dayEndsAt).getTime() - remaining);
  // One task may not appear twice on one screen: the hero carries the next
  // open line, so the slip prints the rest of the day.
  const lines = linesProp ?? receipt.lines;

  return (
    <section className="receipt-paper" aria-label={t('receipt.title')}>
      <div className="receipt-paper-head">
        <span className="receipt-paper-title">{t('receipt.title')}</span>
        <span className="receipt-paper-meta receipt-numeric">
          <bdi>{formatDate(receipt.date, locale)}</bdi>
          {' · '}
          <bdi>{formatClock(closedAt ?? now, locale, receipt.timezone)}</bdi>
        </span>
      </div>
      <hr className="receipt-rule" />

      {lines.length === 0 ? (
        <p className="review-empty">
          {receipt.lines.length === 0 ? t('receipt.empty') : t('receipt.restAbove')}
        </p>
      ) : (
        <ul className="receipt-lines">
          {lines.map((line) => (
            <ReceiptLineRow
              key={`${line.kind}-${line.id}`}
              line={line}
              onToggle={onToggleLine}
              busy={busyLineId === line.id}
            />
          ))}
        </ul>
      )}

      <div className="receipt-paper-foot">
        <span className="receipt-paper-foot-label">{t('receipt.countdownLabel')}</span>
        <span className="receipt-paper-foot-value receipt-numeric">{formatCountdown(t, remaining)}</span>
      </div>
    </section>
  );
}

export function ClosingReceipt({
  receipt,
  onReopen,
  busy,
}: {
  receipt: DayReceiptDto;
  onReopen?: () => void;
  busy?: boolean;
}) {
  const { t, locale } = useTranslation();
  const closedAt = receipt.closedAt ? new Date(receipt.closedAt) : new Date();
  const { hours, minutes } = splitMinutes(receipt.tally.freeMinutes);
  const nextDate = receipt.nextDay.date;

  return (
    <div>
      <p className="receipt-closed-lead">
        {t('receipt.dayClosed', {
          date: formatDate(receipt.date, locale),
        })}
      </p>

      <section className="receipt-paper" aria-label={t('receipt.title')}>
        <div className="receipt-stamp" aria-hidden="true">
          <span className="receipt-stamp-word">{t('receipt.stamped')}</span>
          <span className="receipt-stamp-time receipt-numeric">
            {formatClock(closedAt, locale, receipt.timezone)}
          </span>
        </div>

        <div className="receipt-closed-head">
          <span className="receipt-closed-eyebrow">{t('receipt.title')}</span>
          <div className="receipt-closed-score">
            <span className="receipt-closed-number">{formatNumber(receipt.closedCount, locale)}</span>
            <span className="receipt-closed-of">{t('receipt.closedOf', { total: receipt.totalCount })}</span>
          </div>
          <p className="receipt-closed-time">
            {formatClock(closedAt, locale, receipt.timezone)} ·{' '}
            {t('receipt.countdownValue', { hours, minutes })}
          </p>
        </div>

        <ul className="receipt-tally">
          <li className="receipt-tally-row">
            <span className="receipt-tally-label">{t('receipt.tallyDone')}</span>
            <span className="receipt-tally-value">
              {t('receipt.tallyDoneValue', { count: receipt.tally.itemsDone })}
            </span>
          </li>
          <li className="receipt-tally-row">
            <span className="receipt-tally-label">{t('receipt.tallyFree')}</span>
            <span className="receipt-tally-value receipt-numeric">
              {t('receipt.countdownValue', { hours, minutes })}
            </span>
          </li>
          <li className="receipt-tally-row">
            <span className="receipt-tally-label">{t('receipt.tallyProjects')}</span>
            <span className="receipt-tally-value receipt-numeric">
              {formatNumber(receipt.tally.projectsMoved, locale)}
            </span>
          </li>
        </ul>
      </section>

      <div className="receipt-next-day">
        <div>
          <div className="receipt-next-day-label">
            {t('receipt.nextDay', { date: formatDate(nextDate, locale) })}
          </div>
          <div className="receipt-next-day-time receipt-numeric">
            {receipt.nextDay.firstDueTime
              ? formatClockTime(receipt.nextDay.firstDueTime, locale)
              : formatClock(closedAt, locale, receipt.timezone)}
          </div>
        </div>
        <span className="receipt-next-day-ready">
          {t('receipt.nextDayReady', { count: receipt.nextDay.readyCount })}
        </span>
      </div>

      <a className="receipt-primary-link" href="/review">
        {t('receipt.viewReview')}
      </a>

      {onReopen ? (
        <button type="button" className="receipt-undo" onClick={onReopen} disabled={busy}>
          {t('receipt.undoStamp')}
        </button>
      ) : null}
    </div>
  );
}
