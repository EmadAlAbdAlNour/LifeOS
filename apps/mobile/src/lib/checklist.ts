// Life OS Mobile — Task Checklist Helpers
// Standards: FR-TASK-004
//
// Subtasks live on TaskDto.checklist. Ticking one on the card is optimistic:
// the screen applies the new state immediately and reverts if the PATCH fails.

import type { TaskDto } from '@lifeos/contracts';

export function setChecklistItemCompletion(
  task: TaskDto,
  itemId: string,
  isCompleted: boolean
): TaskDto {
  return {
    ...task,
    checklist: task.checklist.map((item) =>
      item.id === itemId ? { ...item, isCompleted } : item
    ),
  };
}

export function checklistProgress(task: TaskDto): { completed: number; total: number } {
  const total = task.checklist.length;
  const completed = task.checklist.filter((item) => item.isCompleted).length;
  return { completed, total };
}
