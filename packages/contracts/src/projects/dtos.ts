// Life OS — Project Data Transfer Objects (DTOs)
// Standards: FR-PROJ-001 through FR-PROJ-007

import type { PaginationParams } from '../common/pagination';
import type { ISODateString, UUID } from '../common/types';
import type { Project, ProjectMilestone, ProjectStatus } from './types';

export interface CreateMilestoneInput {
  readonly title: string;
  readonly targetDate?: ISODateString | null;
  readonly isCompleted?: boolean;
  readonly order?: number;
}

export interface UpdateMilestoneInput {
  readonly title?: string;
  readonly targetDate?: ISODateString | null;
  readonly isCompleted?: boolean;
  readonly order?: number;
}

export interface CreateProjectInput {
  readonly name: string;
  readonly description?: string | null;
  readonly status?: ProjectStatus;
  readonly targetDate?: ISODateString | null;
  readonly colorTag?: string | null;
  readonly iconTag?: string | null;
  readonly goalId?: UUID | null;
  readonly areaId?: UUID | null;
  readonly milestones?: readonly CreateMilestoneInput[];
}

export interface UpdateProjectInput {
  readonly name?: string;
  readonly description?: string | null;
  readonly status?: ProjectStatus;
  readonly targetDate?: ISODateString | null;
  readonly colorTag?: string | null;
  readonly iconTag?: string | null;
  readonly goalId?: UUID | null;
  readonly areaId?: UUID | null;
}

export interface ProjectQueryFilter extends PaginationParams {
  readonly status?: ProjectStatus | readonly ProjectStatus[];
  readonly goalId?: UUID;
  readonly areaId?: UUID | 'none';
  readonly search?: string;
  readonly includeArchived?: boolean;
}

export interface ProjectDto extends Project {
  readonly progressPercentage: number;
  readonly spendByCurrency?: readonly import('../connected/types').CurrencyTotalsDto[];
  readonly taskCounts?: {
    readonly total: number;
    readonly completed: number;
  };
}

export type ProjectMilestoneDto = ProjectMilestone;
