// HABIT_CONSISTENCY — deterministic, schedule-aware consistency.
//
// Definition (ADR-0002 addendum): over a rolling window (default 30 days,
// ending today in the user's timezone), consistency =
//   completed eligible opportunities / eligible scheduled opportunities.
// - Eligible opportunities derive from the habit schedule: DAILY = every day;
//   SPECIFIC_DAYS = scheduled weekdays; TARGET_COUNT_PER_WEEK = target count
//   per 7-day block (pro-rated for partial blocks at window/creation edges).
// - The window starts no earlier than the habit creation date (local).
// - Paused or archived habits have no eligible opportunities (null result).
// - A day counts completed when a REGULAR_COMPLETION / RESISTED_TRIGGER /
//   COMPLETED_REPLACEMENT record exists that local day. SLIP records do not
//   complete a day but also do not erase a completion the same day.
// - Unlogged eligible days count as not completed (consistent with the
//   existing completion-rate definition in calculateHabitRollingTrends).
// - Zero eligible opportunities => null (never a misleading 0% or 100%).

export interface HabitConsistencyInput {
  readonly createdAt: string | Date;
  readonly isPaused?: boolean;
  readonly isArchived?: boolean;
  readonly schedule?: {
    readonly frequency: string;
    readonly targetDaysOfWeek?: readonly number[] | null;
    readonly targetCountPerPeriod?: number | null;
  } | null;
  readonly records: readonly { readonly timestamp: string | Date; readonly recordType: string }[];
  readonly timezone?: string | null;
  readonly windowDays?: number;
  readonly now?: Date;
}

const COMPLETING = new Set(['REGULAR_COMPLETION', 'RESISTED_TRIGGER', 'COMPLETED_REPLACEMENT']);

/** Local calendar date (YYYY-MM-DD) and weekday (0=Sun) for an instant. */
export function localDateParts(instant: Date, timezone?: string | null): { date: string; weekday: number } {
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short',
    });
    const parts = fmt.formatToParts(instant);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    const weekdays: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return { date: `${get('year')}-${get('month')}-${get('day')}`, weekday: weekdays[get('weekday')] ?? instant.getUTCDay() };
  } catch {
    return { date: instant.toISOString().slice(0, 10), weekday: instant.getUTCDay() };
  }
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay();
}

export interface HabitConsistencyResult {
  readonly percentage: number | null;
  readonly eligible: number;
  readonly completed: number;
}

export function calculateHabitConsistency(input: HabitConsistencyInput): HabitConsistencyResult {
  if (input.isPaused || input.isArchived) return { percentage: null, eligible: 0, completed: 0 };
  const windowDays = input.windowDays ?? 30;
  const now = input.now ?? new Date();
  const today = localDateParts(now, input.timezone).date;
  const created = localDateParts(new Date(input.createdAt), input.timezone).date;
  const windowStart = addDays(today, -(windowDays - 1));
  const start = created > windowStart ? created : windowStart;
  if (start > today) return { percentage: null, eligible: 0, completed: 0 };

  const completedDates = new Set<string>();
  for (const r of input.records) {
    if (!COMPLETING.has(r.recordType)) continue;
    const d = localDateParts(new Date(r.timestamp), input.timezone).date;
    if (d >= start && d <= today) completedDates.add(d);
  }

  const frequency = input.schedule?.frequency ?? 'DAILY';
  let eligible = 0;
  let completed = 0;

  if (frequency === 'TARGET_COUNT_PER_WEEK') {
    const target = input.schedule?.targetCountPerPeriod ?? 0;
    if (target <= 0) return { percentage: null, eligible: 0, completed: 0 };
    // Count whole/partial 7-day blocks from window start; pro-rate partials.
    let cursor = start;
    while (cursor <= today) {
      const blockEnd = addDays(cursor, 6) <= today ? addDays(cursor, 6) : today;
      const blockDays = Math.round((Date.parse(blockEnd) - Date.parse(cursor)) / 86400000) + 1;
      const blockEligible = Math.max(1, Math.round((target * blockDays) / 7));
      let blockCompleted = 0;
      for (let d = cursor; d <= blockEnd; d = addDays(d, 1)) {
        if (completedDates.has(d)) blockCompleted++;
      }
      eligible += blockEligible;
      completed += Math.min(blockCompleted, blockEligible);
      cursor = addDays(blockEnd, 1);
    }
  } else {
    const days = frequency === 'SPECIFIC_DAYS' ? (input.schedule?.targetDaysOfWeek ?? []) : null;
    for (let d = start; d <= today; d = addDays(d, 1)) {
      if (days && days.length > 0 && !days.includes(weekdayOf(d))) continue;
      eligible++;
      if (completedDates.has(d)) completed++;
    }
  }

  if (eligible === 0) return { percentage: null, eligible: 0, completed: 0 };
  return {
    percentage: Math.min(100, Math.max(0, Math.round((completed / eligible) * 100))),
    eligible,
    completed,
  };
}
