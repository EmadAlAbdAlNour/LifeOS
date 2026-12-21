// Life OS — Weekly review calculations (unit)
// Standards: FR-HOME-006, FR-PROJ-005

import { describe, it, expect } from 'vitest';
import {
  computeActual,
  computeDays,
  computeProjectMovement,
  computeSlips,
  isCompletedLate,
  pickNextWeek,
  weekStartFor,
  weekWindowFor,
  dayOfWeekOf,
  type DueDateChangeLike,
  type TaskLike,
} from '../../src/lib/services/review.logic';

const TZ = 'Africa/Cairo';

function task(overrides: Partial<TaskLike> & { id: string }): TaskLike {
  return {
    id: overrides.id,
    title: overrides.title ?? overrides.id,
    status: overrides.status ?? 'TODO',
    priority: overrides.priority ?? 'P3_MEDIUM',
    dueDate: overrides.dueDate ?? null,
    dueTime: overrides.dueTime ?? null,
    completedAt: overrides.completedAt ?? null,
    projectId: overrides.projectId ?? null,
    parentTaskId: overrides.parentTaskId ?? null,
    createdAt: overrides.createdAt ?? '2026-12-01T08:00:00.000Z',
  };
}

const WINDOW = { start: '2026-12-14', end: '2026-12-20' };

describe('week window', () => {
  it('starts the week on the configured day', () => {
    expect(weekStartFor('2026-12-16', 1)).toBe('2026-12-14');
    expect(weekStartFor('2026-12-16', 0)).toBe('2026-12-13');
    expect(weekStartFor('2026-12-16', 6)).toBe('2026-12-12');
    // Saturday remains the product default while explicitly saved Sunday/Monday preferences are preserved.
    expect(weekWindowFor('2026-12-16', 1)).toEqual({ start: '2026-12-14', end: '2026-12-20' });
    expect(weekWindowFor('2026-12-16', 6)).toEqual({ start: '2026-12-12', end: '2026-12-18' });
  });

  it('keeps the window on the calendar across month boundaries', () => {
    expect(weekWindowFor('2026-01-01', 1)).toEqual({ start: '2025-12-29', end: '2026-01-04' });
  });

  it('reads the weekday from the calendar date, not from the machine clock', () => {
    expect(dayOfWeekOf('2026-12-14')).toBe(1);
    expect(dayOfWeekOf('2026-12-20')).toBe(0);
  });
});

describe('late detection', () => {
  it('treats a task completed after its due date as late', () => {
    expect(
      isCompletedLate(
        task({ id: 't1', dueDate: '2026-12-14', completedAt: '2026-12-15T09:00:00.000Z' }),
        TZ
      )
    ).toBe(true);
  });

  it('does not treat same-day completion as late', () => {
    expect(
      isCompletedLate(
        task({ id: 't1', dueDate: '2026-12-14', completedAt: '2026-12-14T20:00:00.000Z' }),
        TZ
      )
    ).toBe(false);
  });

  it('uses the due time when the task was completed on its due date', () => {
    expect(
      isCompletedLate(
        task({ id: 't1', dueDate: '2026-12-14', dueTime: '09:00', completedAt: '2026-12-14T12:00:00.000Z' }),
        TZ
      )
    ).toBe(true);
    expect(
      isCompletedLate(
        task({ id: 't2', dueDate: '2026-12-14', dueTime: '15:00', completedAt: '2026-12-14T11:00:00.000Z' }),
        TZ
      )
    ).toBe(false);
  });
});

describe('what actually happened', () => {
  it('counts planned from due dates and done from completions, separately', () => {
    const tasks = [
      task({ id: 'planned-only', dueDate: '2026-12-15' }),
      task({ id: 'done-on-time', dueDate: '2026-12-15', status: 'DONE', completedAt: '2026-12-15T10:00:00.000Z' }),
      task({ id: 'done-late', dueDate: '2026-12-15', status: 'DONE', completedAt: '2026-12-17T10:00:00.000Z' }),
      // Completed in the week but never planned for it: counts as done, not planned.
      task({ id: 'unscheduled', status: 'DONE', completedAt: '2026-12-16T10:00:00.000Z' }),
      task({ id: 'cancelled', dueDate: '2026-12-15', status: 'CANCELLED' }),
    ];

    expect(computeActual(tasks, WINDOW, TZ)).toEqual({ planned: 3, done: 3, late: 1 });
  });

  it('builds one column per day with the completions that landed on it', () => {
    const days = computeDays(
      [
        task({ id: 'a', dueDate: '2026-12-14', status: 'DONE', completedAt: '2026-12-14T09:00:00.000Z' }),
        task({ id: 'b', dueDate: '2026-12-15', status: 'DONE', completedAt: '2026-12-14T18:00:00.000Z' }),
        task({ id: 'c', dueDate: '2026-12-17', status: 'DONE', completedAt: '2026-12-17T09:00:00.000Z' }),
        task({ id: 'd', dueDate: '2026-12-17', status: 'TODO' }),
        task({ id: 'cancelled', dueDate: '2026-12-17', status: 'CANCELLED' }),
      ],
      WINDOW,
      TZ
    );

    expect(days).toHaveLength(7);
    expect(days[0]).toMatchObject({ date: '2026-12-14', plannedCount: 1, completedCount: 2 });
    // A task completed on Monday but due Tuesday is counted on each relevant axis.
    expect(days[1]).toMatchObject({ date: '2026-12-15', plannedCount: 1, completedCount: 0 });
    expect(days[3]).toMatchObject({ date: '2026-12-17', plannedCount: 2, completedCount: 1 });
    expect(days[6]).toMatchObject({ plannedCount: 0, completedCount: 0 });
  });
});

describe('project movement and stall age', () => {
  const projects = [
    { id: 'p1', name: 'Work', status: 'ACTIVE', createdAt: '2026-11-01T08:00:00.000Z' },
    { id: 'p2', name: 'LifeOS', status: 'ACTIVE', createdAt: '2026-12-01T08:00:00.000Z' },
    { id: 'p3', name: 'Archived', status: 'ARCHIVED', createdAt: '2026-11-01T08:00:00.000Z' },
  ];

  it('measures progress against the week plan and flags a project that never moved', () => {
    const tasks = [
      task({ id: 'a', projectId: 'p1', dueDate: '2026-12-15', status: 'DONE', completedAt: '2026-12-15T09:00:00.000Z' }),
      task({ id: 'b', projectId: 'p1', dueDate: '2026-12-16' }),
      task({ id: 'c', projectId: 'p2', dueDate: '2026-12-15' }),
      task({ id: 'd', projectId: 'p2', dueDate: '2026-12-17' }),
    ];

    const rows = computeProjectMovement(projects, tasks, [], WINDOW, '2026-12-20', TZ);

    expect(rows.map((row) => row.id)).toEqual(['p1', 'p2']);
    expect(rows[0]).toMatchObject({ planned: 2, done: 1, progressPercentage: 50, isStalled: false });
    expect(rows[1]).toMatchObject({ planned: 2, done: 0, progressPercentage: 0, isStalled: true });
    // Nothing was ever completed in LifeOS, so the stall age runs from its creation.
    expect(rows[1].stallDays).toBe(19);
  });

  it('counts a completed milestone as movement and resets the stall age', () => {
    const milestones = [
      { projectId: 'p2', isCompleted: true, updatedAt: '2026-12-18T12:00:00.000Z' },
    ];
    const rows = computeProjectMovement(projects, [], milestones, WINDOW, '2026-12-20', TZ);
    const lifeOs = rows.find((row) => row.id === 'p2');

    expect(lifeOs).toMatchObject({ isStalled: false, stallDays: 2 });
  });

  it('never reports an archived project as stalled work', () => {
    const rows = computeProjectMovement(projects, [], [], WINDOW, '2026-12-20', TZ);
    expect(rows.some((row) => row.id === 'p3')).toBe(false);
  });
});

describe('what slipped more than once', () => {
  const projectNames = new Map([['p1', 'Work']]);

  it('counts a recurring series once with the number of late completions', () => {
    const tasks = [
      task({ id: 'i1', title: 'Review JS lesson', parentTaskId: 'series-1', projectId: 'p1', status: 'DONE', dueDate: '2026-12-14', completedAt: '2026-12-15T09:00:00.000Z' }),
      task({ id: 'i2', title: 'Review JS lesson', parentTaskId: 'series-1', projectId: 'p1', status: 'DONE', dueDate: '2026-12-15', completedAt: '2026-12-16T09:00:00.000Z' }),
      task({ id: 'i3', title: 'Review JS lesson', parentTaskId: 'series-1', projectId: 'p1', status: 'DONE', dueDate: '2026-12-16', completedAt: '2026-12-17T09:00:00.000Z' }),
    ];

    const slipped = computeSlips(tasks, [], WINDOW, TZ, projectNames);
    expect(slipped).toHaveLength(1);
    expect(slipped[0]).toMatchObject({
      id: 'series-1',
      title: 'Review JS lesson',
      projectName: 'Work',
      slipCount: 3,
      lateCount: 3,
    });
  });

  it('counts a due-date push as a slip and ignores pulls earlier', () => {
    const tasks = [
      task({ id: 't1', title: 'Inventory', dueDate: '2026-12-18', status: 'DONE', completedAt: '2026-12-19T09:00:00.000Z' }),
    ];
    const changes: DueDateChangeLike[] = [
      { taskId: 't1', fromDueDate: '2026-12-15', toDueDate: '2026-12-18', createdAt: '2026-12-16T09:00:00.000Z' },
      { taskId: 't1', fromDueDate: '2026-12-18', toDueDate: '2026-12-16', createdAt: '2026-12-17T09:00:00.000Z' },
    ];

    const slipped = computeSlips(tasks, changes, WINDOW, TZ, projectNames);
    expect(slipped).toHaveLength(1);
    expect(slipped[0]).toMatchObject({ slipCount: 2, rescheduleCount: 1, lateCount: 1 });
  });

  it('leaves a single slip off the list', () => {
    const tasks = [
      task({ id: 't1', status: 'DONE', dueDate: '2026-12-14', completedAt: '2026-12-15T09:00:00.000Z' }),
    ];
    expect(computeSlips(tasks, [], WINDOW, TZ, projectNames)).toEqual([]);
  });
});

describe('next week top three', () => {
  const nextWindow = { start: '2026-12-21', end: '2026-12-27' };

  it('picks three open items by priority, then due date', () => {
    const tasks = [
      task({ id: 'low', title: 'Low', priority: 'P4_LOW', dueDate: '2026-12-22' }),
      task({ id: 'urgent', title: 'Urgent', priority: 'P1_URGENT', dueDate: '2026-12-24' }),
      task({ id: 'high', title: 'High', priority: 'P2_HIGH', dueDate: '2026-12-23' }),
      task({ id: 'done', title: 'Done', priority: 'P1_URGENT', status: 'DONE' }),
      task({ id: 'later', title: 'Later', priority: 'P3_MEDIUM', dueDate: '2027-02-01' }),
    ];

    const picks = pickNextWeek(tasks, nextWindow, new Map());
    expect(picks.map((pick) => pick.taskId)).toEqual(['urgent', 'high', 'low']);
    expect(picks.map((pick) => pick.rank)).toEqual([1, 2, 3]);
    expect(picks[0]).toMatchObject({ date: '2026-12-24', dayOfWeek: 4, slot: 'MORNING', startTime: '09:00' });
  });

  it('gives a dateless item a day inside next week and a time slot', () => {
    const picks = pickNextWeek([task({ id: 'x', title: 'Someday', priority: 'P2_HIGH' })], nextWindow, new Map());
    expect(picks[0]).toMatchObject({ date: '2026-12-21', slot: 'MORNING' });
  });

  it('derives the slot from the due time when the task has one', () => {
    const picks = pickNextWeek(
      [task({ id: 'x', title: 'Evening thing', dueDate: '2026-12-22', dueTime: '20:30' })],
      nextWindow,
      new Map()
    );
    expect(picks[0]).toMatchObject({ slot: 'EVENING', startTime: '20:30' });
  });
});
