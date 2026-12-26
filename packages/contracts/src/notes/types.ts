// Life OS — Notes Domain Types
// Standards: FR-NOTE-001 through FR-NOTE-006

import type { ISODateTimeString, UUID } from '../common/types';

export const NOTE_PARENT_TYPES = ['TASK', 'PROJECT', 'GOAL', 'HABIT'] as const;
export type NoteParentType = (typeof NOTE_PARENT_TYPES)[number];

export interface Note {
  readonly id: UUID;
  readonly userId: UUID;
  readonly title: string;
  readonly content: string; // Markdown text
  readonly tags: readonly string[];
  /** Explicit nullable relational foreign keys (FR-NOTE-002) */
  readonly taskId?: UUID | null;
  readonly projectId?: UUID | null;
  readonly goalId?: UUID | null;
  readonly habitDefinitionId?: UUID | null;
  readonly areaId?: UUID | null;
  readonly area?: import('../connected/types').AreaSummary | null;
  readonly parent?: { readonly type: NoteParentType; readonly id: UUID; readonly title: string } | null;
  readonly inboxAt?: ISODateTimeString | null;
  /** Historical detachment audit context (FR-NOTE-002) prevents silent orphaning on parent deletion */
  readonly detachedParentTitle?: string | null;
  readonly detachedAt?: ISODateTimeString | null;
  readonly detachedParentType?: NoteParentType | null;
  readonly isPinned: boolean;
  readonly isArchived: boolean;
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
}
