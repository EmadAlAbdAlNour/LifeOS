// Life OS Mobile — Task Checklist Helper Tests
// Standards: FR-TASK-004

import { describe, it, expect } from 'vitest';
import type { TaskDto } from '@lifeos/contracts';
import { checklistProgress, setChecklistItemCompletion } from '../src/lib/checklist';

const task = {
  id: 'task-1',
  title: 'Ship the release',
  priority: 'P2_HIGH',
  status: 'TODO',
  checklist: [
    { id: 'item-1', title: 'Write notes', isCompleted: false, order: 0 },
    { id: 'item-2', title: 'Tag build', isCompleted: true, order: 1 },
  ],
  isPinnedForToday: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
} as unknown as TaskDto;

describe('Mobile task checklist helpers', () => {
  it('marks one subtask complete without touching the others', () => {
    const updated = setChecklistItemCompletion(task, 'item-1', true);
    expect(updated.checklist.map((i) => i.isCompleted)).toEqual([true, true]);
    expect(task.checklist.map((i) => i.isCompleted)).toEqual([false, true]);
  });

  it('reverts a subtask by applying the previous state', () => {
    const reverted = setChecklistItemCompletion(task, 'item-1', false);
    expect(reverted.checklist.map((i) => i.isCompleted)).toEqual([false, true]);
  });

  it('reports subtask progress for the card counter', () => {
    expect(checklistProgress(task)).toEqual({ completed: 1, total: 2 });
  });
});
