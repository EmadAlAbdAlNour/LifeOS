// Life OS Mobile — Human-readable labels for domain enum values
// Standards: NFR-L10N-001, AGENTS.md §3.1
//
// Mirrors apps/web/src/lib/i18n/enums.ts. Raw values such as P1_URGENT,
// ON_HOLD or DAILY used to leak into the mobile screens; every enum rendered to
// a person goes through here, so both languages stay in step with the
// dictionary.

export const TASK_PRIORITY_KEYS: Record<string, string> = {
  P1_URGENT: 'tasks.p1Urgent',
  P2_HIGH: 'tasks.p2High',
  P3_MEDIUM: 'tasks.p3Medium',
  P4_LOW: 'tasks.p4Low',
};

export const TASK_STATUS_KEYS: Record<string, string> = {
  TODO: 'tasks.statusTodo',
  IN_PROGRESS: 'tasks.statusInProgress',
  BLOCKED: 'tasks.statusBlocked',
  DONE: 'tasks.statusDone',
  CANCELLED: 'tasks.statusCancelled',
};

export const RECURRENCE_KEYS: Record<string, string> = {
  DAILY: 'tasks.recurrenceDaily',
  WEEKLY: 'tasks.recurrenceWeekly',
  MONTHLY: 'tasks.recurrenceMonthly',
  YEARLY: 'tasks.recurrenceYearly',
};

export const PROJECT_STATUS_KEYS: Record<string, string> = {
  PLANNING: 'status.planning',
  ACTIVE: 'status.active',
  ON_HOLD: 'status.onHold',
  COMPLETED: 'status.completed',
  ARCHIVED: 'status.archived',
  DROPPED: 'status.dropped',
};

export type TranslateFn = (path: string, params?: Record<string, string | number>) => string;

/**
 * Resolves an enum value to its localized label, falling back to the raw value
 * when the dictionary has no entry (t() echoes the key path when missing).
 */
export function enumLabel(
  t: TranslateFn,
  value: string | null | undefined,
  keys: Record<string, string>
): string {
  if (!value) return '';
  const dictKey = keys[value];
  if (!dictKey) return value;
  const label = t(dictKey);
  return label === dictKey ? value : label;
}

/**
 * A search result's meta line. The route answers in codes (a task's priority,
 * DONE once it is finished, a project's status), so the app says them in the
 * reader's language; a note's meta is already a date.
 */
export function searchMetaLabel(
  t: TranslateFn,
  type: 'task' | 'note' | 'project',
  meta: string
): string {
  if (type === 'note') return meta;
  if (type === 'project') return enumLabel(t, meta, PROJECT_STATUS_KEYS);
  return meta in TASK_STATUS_KEYS
    ? enumLabel(t, meta, TASK_STATUS_KEYS)
    : enumLabel(t, meta, TASK_PRIORITY_KEYS);
}
