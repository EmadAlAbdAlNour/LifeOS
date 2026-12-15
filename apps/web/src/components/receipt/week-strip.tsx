'use client';

// The week strip: the only part of the page that looks past today. Seven cells
// from today forward, each the weekday's short name and how many open items are
// due on it, and beside them one quiet number for what the week has already
// closed. No card, no accent, no colour of its own: the cells sit on the page
// ground and the count is the only thing that carries a number.

import type { ReceiptWeekDto } from '@lifeos/contracts';
import { useTranslation } from '@/lib/i18n';
import { formatNumber } from '@/lib/i18n/format-duration';

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

export function WeekStrip({ week }: { week: ReceiptWeekDto }) {
  const { t, locale } = useTranslation();

  return (
    <section className="receipt-week" aria-label={t('receipt.weekLabel')}>
      <ol className="receipt-week-days">
        {week.days.map((day) => (
          <li
            key={day.date}
            className="receipt-week-day"
            data-today={day.isToday ? 'true' : undefined}
            data-empty={day.openCount === 0 ? 'true' : undefined}
            aria-current={day.isToday ? 'date' : undefined}
          >
            <span className="receipt-week-name">{t(`enums.weekday.${WEEKDAY_KEYS[day.dayOfWeek]}`)}</span>
            {day.openCount > 0 ? (
              <span className="receipt-week-count receipt-numeric" aria-hidden="true">
                {formatNumber(day.openCount, locale)}
              </span>
            ) : null}
            {/* The visible cell is a name and a bare number, which reads as
                nothing on its own; the count and its noun are spoken from here. */}
            <span className="sr-only">{t('receipt.weekDayOpen', { count: day.openCount })}</span>
          </li>
        ))}
      </ol>
      <p className="receipt-week-done">{t('receipt.weekDone', { count: week.doneThisWeek })}</p>
    </section>
  );
}
