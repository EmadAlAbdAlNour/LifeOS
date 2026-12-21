// Life OS — Human-readable labels for domain enum values
// Standards: NFR-L10N-001, AGENTS.md §3.1
//
// Raw values such as P1_URGENT, ON_TRACK or DAILY (MORNING) used to leak into
// the interface. Every enum rendered to a person goes through here, so both
// languages stay in step with the dictionary.

import type { SearchResultType } from '@lifeos/contracts';

export const TASK_PRIORITY_KEYS: Record<string, string> = {
  P1_URGENT: 'enums.taskPriority.P1_URGENT',
  P2_HIGH: 'enums.taskPriority.P2_HIGH',
  P3_MEDIUM: 'enums.taskPriority.P3_MEDIUM',
  P4_LOW: 'enums.taskPriority.P4_LOW',
};

export const TASK_STATUS_KEYS: Record<string, string> = {
  TODO: 'enums.taskStatus.TODO',
  IN_PROGRESS: 'enums.taskStatus.IN_PROGRESS',
  BLOCKED: 'enums.taskStatus.BLOCKED',
  DONE: 'enums.taskStatus.DONE',
  CANCELLED: 'enums.taskStatus.CANCELLED',
};

export const RECURRENCE_KEYS: Record<string, string> = {
  DAILY: 'enums.recurrence.DAILY',
  WEEKLY: 'enums.recurrence.WEEKLY',
  MONTHLY: 'enums.recurrence.MONTHLY',
  YEARLY: 'enums.recurrence.YEARLY',
};

export const PROJECT_STATUS_KEYS: Record<string, string> = {
  PLANNING: 'enums.projectStatus.PLANNING',
  ACTIVE: 'enums.projectStatus.ACTIVE',
  ON_HOLD: 'enums.projectStatus.ON_HOLD',
  COMPLETED: 'enums.projectStatus.COMPLETED',
  ARCHIVED: 'enums.projectStatus.ARCHIVED',
  DROPPED: 'enums.projectStatus.DROPPED',
};

export const GOAL_STATUS_KEYS: Record<string, string> = {
  ACTIVE: 'enums.goalStatus.ACTIVE',
  COMPLETED: 'enums.goalStatus.COMPLETED',
  ARCHIVED: 'enums.goalStatus.ARCHIVED',
};

export const GOAL_VELOCITY_KEYS: Record<string, string> = {
  ON_TRACK: 'enums.goalVelocity.ON_TRACK',
  AT_RISK: 'enums.goalVelocity.AT_RISK',
  BEHIND: 'enums.goalVelocity.BEHIND',
  EXPIRED: 'enums.goalVelocity.EXPIRED',
};

export const HABIT_FREQUENCY_KEYS: Record<string, string> = {
  DAILY: 'enums.habitFrequency.DAILY',
  SPECIFIC_DAYS: 'enums.habitFrequency.SPECIFIC_DAYS',
  TARGET_COUNT_PER_WEEK: 'enums.habitFrequency.TARGET_COUNT_PER_WEEK',
};

export const TIME_OF_DAY_KEYS: Record<string, string> = {
  ANY_TIME: 'enums.timeOfDay.ANY_TIME',
  MORNING: 'enums.timeOfDay.MORNING',
  AFTERNOON: 'enums.timeOfDay.AFTERNOON',
  EVENING: 'enums.timeOfDay.EVENING',
  NIGHT: 'enums.timeOfDay.NIGHT',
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
 * DONE once it is finished, a project's status), so the shell says them in the
 * reader's language; a note's meta is already a date.
 */
export function searchMetaLabel(
  t: TranslateFn,
  type: SearchResultType,
  meta: string
): string {
  if (type === 'note') return meta;
  if (type === 'project') return enumLabel(t, meta, PROJECT_STATUS_KEYS);
  return meta in TASK_STATUS_KEYS
    ? enumLabel(t, meta, TASK_STATUS_KEYS)
    : enumLabel(t, meta, TASK_PRIORITY_KEYS);
}
