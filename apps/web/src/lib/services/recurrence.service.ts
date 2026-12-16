// Life OS — Schedule-Anchored Recurrence Engine
// Standards: FR-TASK-006, FR-TASK-007, ADR 0001 §8.2

import { type TaskRecurrenceRule } from '@lifeos/contracts';

/**
 * Normalizes a Date to UTC midnight (YYYY-MM-DD 00:00:00.000Z) to ensure date-only arithmetic.
 */
export function toUtcDateOnly(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Returns days in a given UTC month (1-indexed month: 1=Jan, 2=Feb, ..., 12=Dec).
 */
export function getDaysInUtcMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Calculates the next occurrence date for a recurring task based on its schedule anchor.
 *
 * Rules:
 * 1. Schedule-Anchored: The next date is calculated based on anchorDate (the scheduled dueDate).
 * 2. Duplicate Prevention / Overdue Catch-Up: If the task is overdue, the engine advances along
 *    the schedule timeline until it reaches the next upcoming scheduled date on or after referenceDate,
 *    preventing backlogged duplicate task cascades.
 * 3. End Date Bounds: Returns null if the calculated date exceeds rule.endDate.
 */
export function calculateNextOccurrence(
  anchorDate: Date,
  rule: TaskRecurrenceRule,
  referenceDate: Date = new Date()
): Date | null {
  const anchor = toUtcDateOnly(anchorDate);
  const ref = toUtcDateOnly(referenceDate);
  const interval = Math.max(1, rule.interval || 1);

  let candidate: Date;

  switch (rule.frequency) {
    case 'DAILY': {
      candidate = new Date(anchor.getTime());
      // Step at least one interval forward
      candidate.setUTCDate(candidate.getUTCDate() + interval);
      // If overdue, advance by interval steps until candidate is strictly ahead of anchor and >= ref
      while (candidate.getTime() <= anchor.getTime() || candidate.getTime() < ref.getTime()) {
        candidate.setUTCDate(candidate.getUTCDate() + interval);
      }
      break;
    }

    case 'WEEKLY': {
      const days = rule.daysOfWeek && rule.daysOfWeek.length > 0 ? [...rule.daysOfWeek].sort((a, b) => a - b) : [anchor.getUTCDay()];
      candidate = new Date(anchor.getTime());

      // Find next day in the current week after anchor's day of week
      const currentDay = candidate.getUTCDay();
      const nextDayInWeek = days.find((d) => d > currentDay);

      if (nextDayInWeek !== undefined) {
        candidate.setUTCDate(candidate.getUTCDate() + (nextDayInWeek - currentDay));
      } else {
        // Advance to next interval week at the first specified day
        const daysToNextWeek = 7 * interval - currentDay + days[0];
        candidate.setUTCDate(candidate.getUTCDate() + daysToNextWeek);
      }

      // If still before or equal to ref, cycle forward in weekly intervals until strictly ahead of anchor and >= ref
      while (candidate.getTime() <= anchor.getTime() || candidate.getTime() < ref.getTime()) {
        const cDay = candidate.getUTCDay();
        const nextD = days.find((d) => d > cDay);
        if (nextD !== undefined) {
          candidate.setUTCDate(candidate.getUTCDate() + (nextD - cDay));
        } else {
          candidate.setUTCDate(candidate.getUTCDate() + (7 * interval - cDay + days[0]));
        }
      }
      break;
    }

    case 'MONTHLY': {
      candidate = new Date(anchor.getTime());
      const targetDay = rule.dayOfMonth ?? anchor.getUTCDate();

      // Advance by interval months
      const nextYear = candidate.getUTCFullYear();
      let nextMonth = candidate.getUTCMonth() + interval;

      const advanceMonth = (y: number, m: number) => {
        const dInM = getDaysInUtcMonth(y + Math.floor(m / 12), (m % 12) + 1);
        const dayToUse = Math.min(targetDay, dInM);
        return new Date(Date.UTC(y + Math.floor(m / 12), m % 12, dayToUse));
      };

      candidate = advanceMonth(nextYear, nextMonth);

      // If overdue, advance monthly cycles until candidate is >= ref
      while (candidate.getTime() <= anchor.getTime() || candidate.getTime() < ref.getTime()) {
        nextMonth += interval;
        candidate = advanceMonth(nextYear, nextMonth);
      }
      break;
    }

    case 'YEARLY': {
      candidate = new Date(anchor.getTime());
      const targetMonth = rule.monthOfYear ? rule.monthOfYear - 1 : candidate.getUTCMonth();
      const targetDay = rule.dayOfMonth ?? candidate.getUTCDate();

      const advanceYear = (baseYear: number) => {
        const y = baseYear + interval;
        const dInM = getDaysInUtcMonth(y, targetMonth + 1);
        const dayToUse = Math.min(targetDay, dInM);
        return new Date(Date.UTC(y, targetMonth, dayToUse));
      };

      let currentYear = candidate.getUTCFullYear();
      candidate = advanceYear(currentYear);

      while (candidate.getTime() <= anchor.getTime() || candidate.getTime() < ref.getTime()) {
        currentYear += interval;
        candidate = advanceYear(currentYear);
      }
      break;
    }

    default:
      return null;
  }

  // End boundary verification
  if (rule.endDate) {
    const end = toUtcDateOnly(new Date(rule.endDate));
    if (candidate.getTime() > end.getTime()) {
      return null;
    }
  }

  return candidate;
}
