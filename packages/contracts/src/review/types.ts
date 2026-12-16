// Life OS — Weekly Review Domain Types
// Standards: FR-HOME-006 (weekly review), FR-PROJ-005 (project progress)

/**
 * The time slot a next-week item is planned into. Slots are coarse on purpose:
 * the review proposes a part of the day, not a minute-precise appointment.
 */
export const REVIEW_SLOTS = ['MORNING', 'MIDDAY', 'EVENING'] as const;
export type ReviewSlot = (typeof REVIEW_SLOTS)[number];

/** Morning starts at 06:00, midday at 12:00, evening at 18:00 (local time). */
export const REVIEW_SLOT_START_HOURS: Record<ReviewSlot, number> = {
  MORNING: 6,
  MIDDAY: 12,
  EVENING: 18,
};

/** A slot is "late" when a day ends with the receipt still open; this is the hour it ends. */
export const REVIEW_SLOT_LABELS = {
  MORNING: 'morning',
  MIDDAY: 'midday',
  EVENING: 'evening',
} as const;
