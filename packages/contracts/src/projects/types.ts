// Life OS — Project Domain Types
// Standards: FR-PROJ-001 through FR-PROJ-007

import type { ISODateString, ISODateTimeString, UUID } from '../common/types';

export const PROJECT_STATUSES = ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED', 'DROPPED'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface ProjectMilestone {
  readonly id: UUID;
  readonly projectId: UUID;
  readonly title: string;
  readonly targetDate?: ISODateString | null;
  readonly isCompleted: boolean;
  readonly order: number;
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
}

export interface Project {
  readonly id: UUID;
  readonly userId: UUID;
  readonly name: string;
  readonly description?: string | null;
  readonly status: ProjectStatus;
  readonly targetDate?: ISODateString | null;
  readonly colorTag?: string | null;
  readonly iconTag?: string | null;
  readonly goalId?: UUID | null;
  readonly areaId?: UUID | null;
  readonly area?: import('../connected/types').AreaSummary | null;
  readonly goal?: { readonly id: UUID; readonly title: string } | null;
  /** Set when the project was dropped; null otherwise. */
  readonly droppedAt?: ISODateTimeString | null;
  readonly milestones: readonly ProjectMilestone[];
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
}

/**
 * Calculates project progress percentage (0 to 100).
 * Standard: FR-PROJ-005: (Completed Tasks / Total Linked Tasks) * 100.
 * If totalTasks is 0, falls back to milestone completion if milestones exist, else 0.
 */
export function calculateProjectProgress(
  completedTasks: number,
  totalTasks: number,
  milestones?: readonly { isCompleted: boolean }[]
): number {
  if (totalTasks > 0) {
    const ratio = (completedTasks / totalTasks) * 100;
    return Math.min(100, Math.max(0, Math.round(ratio)));
  }

  if (milestones && milestones.length > 0) {
    const completedMilestones = milestones.filter((m) => m.isCompleted).length;
    const ratio = (completedMilestones / milestones.length) * 100;
    return Math.min(100, Math.max(0, Math.round(ratio)));
  }

  return 0;
}
