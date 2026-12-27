// Life OS — Notes Data Transfer Objects (DTOs)
// Standards: FR-NOTE-001 through FR-NOTE-006

import type { PaginationParams } from '../common/pagination';
import type { UUID } from '../common/types';
import type { Note, NoteParentType } from './types';

export interface CreateNoteInput {
  readonly title: string;
  readonly content?: string;
  readonly tags?: readonly string[];
  readonly parentType?: NoteParentType | null;
  readonly taskId?: UUID | null;
  readonly projectId?: UUID | null;
  readonly goalId?: UUID | null;
  readonly habitDefinitionId?: UUID | null;
  readonly areaId?: UUID | null;
  readonly inInbox?: boolean;
  readonly isPinned?: boolean;
}

export interface UpdateNoteInput {
  readonly title?: string;
  readonly content?: string;
  readonly tags?: readonly string[];
  readonly parentType?: NoteParentType | null;
  readonly taskId?: UUID | null;
  readonly projectId?: UUID | null;
  readonly goalId?: UUID | null;
  readonly habitDefinitionId?: UUID | null;
  readonly areaId?: UUID | null;
  readonly inInbox?: boolean;
  readonly isPinned?: boolean;
  readonly isArchived?: boolean;
}

export interface NoteQueryFilter extends PaginationParams {
  readonly search?: string;
  readonly tag?: string;
  readonly taskId?: UUID;
  readonly projectId?: UUID;
  readonly goalId?: UUID;
  readonly habitDefinitionId?: UUID;
  readonly isPinned?: boolean;
  readonly isArchived?: boolean;
  readonly unlinkedOnly?: boolean;
  readonly areaId?: UUID | 'none';
  readonly inInbox?: boolean;
}

export type NoteDto = Note;
