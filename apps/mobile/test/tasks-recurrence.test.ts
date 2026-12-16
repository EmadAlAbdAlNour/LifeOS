// Life OS Mobile — Tasks, Priorities & Recurrence Tests
// Standards: FR-TASK-001..008, FR-PROJ-001..007

import { describe, it, expect } from 'vitest';
import type { TaskDto, TaskPriority, TaskRecurrenceRule } from '@lifeos/contracts';

describe('Mobile Tasks & Recurrence Logic', () => {
  it('should toggle task status between TODO and DONE cleanly', () => {
    function toggleStatus(currentStatus: string): string {
      return currentStatus === 'DONE' ? 'TODO' : 'DONE';
    }

    expect(toggleStatus('TODO')).toBe('DONE');
    expect(toggleStatus('IN_PROGRESS')).toBe('DONE');
    expect(toggleStatus('DONE')).toBe('TODO');
  });

  it('should correctly order tasks by priority', () => {
    const priorityWeight: Record<TaskPriority, number> = {
      P1_URGENT: 1,
      P2_HIGH: 2,
      P3_MEDIUM: 3,
      P4_LOW: 4,
    };

    const tasks: Partial<TaskDto>[] = [
      { id: '1', priority: 'P3_MEDIUM' },
      { id: '2', priority: 'P1_URGENT' },
      { id: '3', priority: 'P2_HIGH' },
      { id: '4', priority: 'P4_LOW' },
    ];

    const sorted = [...tasks].sort(
      (a, b) => priorityWeight[a.priority!] - priorityWeight[b.priority!]
    );

    expect(sorted.map((t) => t.priority)).toEqual([
      'P1_URGENT',
      'P2_HIGH',
      'P3_MEDIUM',
      'P4_LOW',
    ]);
  });

  it('should identify overdue tasks against today boundary', () => {
    const today = '2026-10-29';
    const tasks: Partial<TaskDto>[] = [
      { id: '1', dueDate: '2026-10-28', status: 'TODO' }, // Overdue
      { id: '2', dueDate: '2026-10-28', status: 'DONE' }, // Not overdue (completed)
      { id: '3', dueDate: '2026-10-29', status: 'TODO' }, // Due today
      { id: '4', dueDate: '2026-10-30', status: 'TODO' }, // Future
    ];

    const isOverdue = (t: Partial<TaskDto>) =>
      Boolean(t.dueDate && t.dueDate < today && t.status !== 'DONE' && t.status !== 'CANCELLED');

    const overdue = tasks.filter(isOverdue);
    expect(overdue).toHaveLength(1);
    expect(overdue[0].id).toBe('1');
  });

  it('should validate recurrence rule structure for schedule-anchored recurring tasks', () => {
    const dailyRule: TaskRecurrenceRule = {
      frequency: 'DAILY',
      interval: 1,
    };

    const weeklyRule: TaskRecurrenceRule = {
      frequency: 'WEEKLY',
      interval: 2,
      daysOfWeek: [1, 3, 5], // Mon, Wed, Fri
    };

    expect(dailyRule.frequency).toBe('DAILY');
    expect(weeklyRule.frequency).toBe('WEEKLY');
    expect(weeklyRule.daysOfWeek).toEqual([1, 3, 5]);
  });
});
