// Life OS — Day receipt calculations (unit)
// Standards: FR-HOME-001..006

import { describe, it, expect } from 'vitest';
import {
  DAY_BUDGET_MINUTES,
  HABIT_DURATION_MINUTES,
  buildHabitLines,
  buildTaskLines,
  computeTally,
  splitMinutes,
  taskBelongsToReceipt,
  taskDurationMinutes,
  type ReceiptTaskLike,
} from '../../src/lib/services/receipt.logic';

const TZ = 'Africa/Cairo';
const TODAY = '2026-12-15';

function task(overrides: Partial<ReceiptTaskLike> & { id: string }): ReceiptTaskLike {
  return {
    id: overrides.id,
    title: overrides.title ?? overrides.id,
    status: overrides.status ?? 'TODO',
    priority: overrides.priority ?? 'P3_MEDIUM',
    projectId: overrides.projectId ?? null,
    projectName: overrides.projectName ?? null,
    dueDate: overrides.dueDate ?? null,
    dueTime: overrides.dueTime ?? null,
    completedAt: overrides.completedAt ?? null,
    estimatedMinutes: overrides.estimatedMinutes ?? null,
    isPinnedForToday: overrides.isPinnedForToday ?? false,
    createdAt: overrides.createdAt ?? '2026-12-14T08:00:00.000Z',
  };
}

describe('which tasks belong on the receipt', () => {
  it('includes a task due today', () => {
    expect(taskBelongsToReceipt(task({ id: 'a', dueDate: TODAY }), TODAY, TZ, true)).toBe(true);
  });

  it('includes a task completed today even when it was due another day', () => {
    expect(
      taskBelongsToReceipt(
        task({ id: 'a', dueDate: '2026-12-10', status: 'DONE', completedAt: '2026-12-15T09:00:00.000Z' }),
        TODAY,
        TZ,
        true
      )
    ).toBe(true);
  });

  it('keeps pinned work on today only', () => {
    const pinned = task({ id: 'a', isPinnedForToday: true });
    expect(taskBelongsToReceipt(pinned, TODAY, TZ, true)).toBe(true);
    expect(taskBelongsToReceipt(pinned, '2026-12-14', TZ, false)).toBe(false);
  });

  it('never shows a cancelled task', () => {
    expect(taskBelongsToReceipt(task({ id: 'a', dueDate: TODAY, status: 'CANCELLED' }), TODAY, TZ, true)).toBe(false);
  });
});

describe('durations', () => {
  it('uses the explicit estimate when there is one', () => {
    expect(taskDurationMinutes({ estimatedMinutes: 35, priority: 'P1_URGENT' })).toBe(35);
  });

  it('falls back to a priority estimate when the task has none', () => {
    expect(taskDurationMinutes({ estimatedMinutes: null, priority: 'P1_URGENT' })).toBe(45);
    expect(taskDurationMinutes({ estimatedMinutes: null, priority: 'P4_LOW' })).toBe(10);
    expect(taskDurationMinutes({ estimatedMinutes: null, priority: 'SOMETHING_NEW' })).toBe(20);
  });
});

describe('receipt lines', () => {
  it('puts closed lines first and keeps struck-through state on them', () => {
    const lines = buildTaskLines(
      [
        task({ id: 'open', title: 'Open', dueDate: TODAY, dueTime: '09:00' }),
        task({ id: 'done', title: 'Done', dueDate: TODAY, status: 'DONE', completedAt: '2026-12-15T10:00:00.000Z' }),
      ],
      TODAY,
      TZ,
      true
    );

    expect(lines.map((line) => line.id)).toEqual(['done', 'open']);
    expect(lines[0].isDone).toBe(true);
    expect(lines[1].isDone).toBe(false);
  });

  it('marks a task closed after its due date as late', () => {
    const lines = buildTaskLines(
      [task({ id: 'late', dueDate: '2026-12-13', status: 'DONE', completedAt: '2026-12-15T10:00:00.000Z' })],
      TODAY,
      TZ,
      true
    );
    expect(lines[0].isLate).toBe(true);
  });

  it('gives habits their own lines with a fixed duration', () => {
    const lines = buildHabitLines([
      { id: 'h1', title: 'Walk', isDone: false, dueTime: null },
      { id: 'h2', title: 'Read', isDone: true, dueTime: null },
    ]);

    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ kind: 'HABIT', durationMinutes: HABIT_DURATION_MINUTES });
    expect(lines[0].id).toBe('h2');
  });
});

describe('the closing tally', () => {
  it('adds up closed items, projects moved, and the free time left', () => {
    const lines = buildTaskLines(
      [
        task({ id: 'a', dueDate: TODAY, status: 'DONE', projectId: 'p1', completedAt: '2026-12-15T09:00:00.000Z', estimatedMinutes: 30 }),
        task({ id: 'b', dueDate: TODAY, status: 'DONE', projectId: 'p1', completedAt: '2026-12-15T10:00:00.000Z', estimatedMinutes: 30 }),
        task({ id: 'c', dueDate: TODAY, projectId: 'p2', estimatedMinutes: 60 }),
      ],
      TODAY,
      TZ,
      true
    );

    const tally = computeTally(lines, ['p1', 'p1']);
    expect(tally.itemsDone).toBe(2);
    expect(tally.itemsTotal).toBe(3);
    expect(tally.projectsMoved).toBe(1);
    expect(tally.freeMinutes).toBe(DAY_BUDGET_MINUTES - 120);
  });

  it('never reports negative free time', () => {
    const lines = buildTaskLines(
      [task({ id: 'a', dueDate: TODAY, estimatedMinutes: DAY_BUDGET_MINUTES + 120 })],
      TODAY,
      TZ,
      true
    );
    expect(computeTally(lines, []).freeMinutes).toBe(0);
  });

  it('splits minutes into hours and minutes for display', () => {
    expect(splitMinutes(75)).toEqual({ hours: 1, minutes: 15 });
    expect(splitMinutes(0)).toEqual({ hours: 0, minutes: 0 });
    expect(splitMinutes(-5)).toEqual({ hours: 0, minutes: 0 });
  });
});
