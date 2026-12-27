// Life OS — Task Data Transfer Objects (DTOs)
// Standards: FR-TASK-001 through FR-TASK-008

import type { PaginationParams } from '../common/pagination';
import type { ISODateString, ISODateTimeString, UUID } from '../common/types';
import type { RecurrenceFrequency, Task, TaskPriority, TaskStatus } from './types';

export interface ChecklistItemInput {
  readonly id?: UUID;
  readonly title: string;
  readonly isCompleted?: boolean;
  readonly order?: number;
}

export interface UpdateChecklistItemInput {
  readonly title?: string;
  readonly isCompleted?: boolean;
  readonly order?: number;
}

export interface TaskRecurrenceRuleInput {
  readonly frequency: RecurrenceFrequency;
  readonly interval?: number;
  readonly daysOfWeek?: readonly number[];
  readonly dayOfMonth?: number;
  readonly monthOfYear?: number;
  readonly endDate?: ISODateTimeString | null;
  readonly count?: number | null;
}

export interface CreateTaskInput {
  readonly title: string;
  readonly description?: string | null;
  readonly priority?: TaskPriority;
  readonly status?: TaskStatus;
  readonly dueDate?: ISODateString | null;
  readonly dueTime?: string | null;
  readonly timezone?: string | null;
  readonly projectId?: UUID | null;
  readonly goalId?: UUID | null;
  readonly areaId?: UUID | null;
  readonly inInbox?: boolean;
  readonly parentTaskId?: UUID | null;
  readonly recurrenceRule?: TaskRecurrenceRuleInput | null;
  readonly checklist?: readonly ChecklistItemInput[];
  readonly estimatedMinutes?: number | null;
  readonly isPinnedForToday?: boolean;
}

export interface UpdateTaskInput {
  readonly title?: string;
  readonly description?: string | null;
  readonly priority?: TaskPriority;
  readonly status?: TaskStatus;
  readonly dueDate?: ISODateString | null;
  readonly dueTime?: string | null;
  readonly timezone?: string | null;
  readonly projectId?: UUID | null;
  readonly goalId?: UUID | null;
  readonly areaId?: UUID | null;
  readonly inInbox?: boolean;
  readonly recurrenceRule?: TaskRecurrenceRuleInput | null;
  readonly checklist?: readonly ChecklistItemInput[];
  readonly estimatedMinutes?: number | null;
  readonly isPinnedForToday?: boolean;
}

export interface TaskQueryFilter extends PaginationParams {
  readonly status?: TaskStatus | readonly TaskStatus[];
  readonly priority?: TaskPriority | readonly TaskPriority[];
  readonly dueDate?: ISODateString;
  readonly dueBefore?: ISODateString;
  readonly dueAfter?: ISODateString;
  readonly projectId?: UUID;
  readonly goalId?: UUID;
  readonly areaId?: UUID | 'none';
  readonly search?: string;
  readonly inInbox?: boolean;
  readonly isPinnedForToday?: boolean;
  readonly isOverdue?: boolean;
}

export type TaskDto = Task;
