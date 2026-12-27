'use client';

// Life OS — Connected system (web UI slice)
// Local types + request helpers for the connected API surface in
// CONNECTED_SPEC.md. The shared api-client does not expose these methods yet,
// so these call the client's generic get/post/patch/delete helpers, which keep
// the same auth, refresh and envelope handling as every other call. When the
// coordinator adds typed api-client methods, this file is the one place to
// swap over.

import { apiClient } from '@/lib/api';
import type {
  GoalDto,
  HabitWithScheduleDto,
  HomeDashboardDto,
  NoteDto,
  ProjectDto,
  SavingsTargetDto,
  TaskDto,
  TransactionDto,
} from '@lifeos/contracts';

export type EntityType =
  | 'task'
  | 'project'
  | 'goal'
  | 'habit'
  | 'note'
  | 'area'
  | 'category'
  | 'savingsTarget';

export type RelatedItemType = EntityType | 'transaction' | 'milestone' | 'checklistItem';

export interface AreaSummary {
  id: string;
  name: string;
  colorTag: string | null;
  iconTag: string | null;
}

export interface LifeArea extends AreaSummary {
  sortOrder?: number;
  archivedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  counts?: { tasks: number; projects: number; goals: number; habits: number; notes: number };
}

export interface EntityOption {
  id: string;
  title: string;
  context?: string | null;
}

export interface OptionsResponse {
  items: EntityOption[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface RelatedItem {
  type: RelatedItemType;
  id: string;
  title: string;
  meta?: string | null;
  context?: string | null;
}

export interface RelatedGroup {
  key: string;
  count: number;
  items: RelatedItem[];
}

export interface RelatedResponse {
  entityType: string;
  entityId: string;
  groups: RelatedGroup[];
}

export interface InboxItem {
  type: 'task' | 'note';
  id: string;
  title: string;
  createdAt: string;
  inboxAt: string | null;
  meta?: string | null;
}

export interface OrganizeItem {
  ruleId: string;
  entityType: string;
  entityId: string;
  title: string;
  ageDays?: number | null;
  reasonKey: string;
}

export interface OrganizeGroup {
  ruleId: string;
  count: number;
  items: OrganizeItem[];
}

export interface CalendarItem {
  type: string;
  id: string;
  title: string;
  date: string;
  kind: 'due' | 'target' | 'milestone' | 'habit';
  meta?: string | null;
}

export interface SearchItem {
  type: string;
  id: string;
  title: string;
  meta?: string | null;
  context?: string | null;
}

export interface AreaOverview {
  area: LifeArea;
  counts: { tasks: number; projects: number; goals: number; habits: number; notes: number };
  todayTasks: RelatedItem[];
  activeGoals: RelatedItem[];
  activeProjects: RelatedItem[];
  recentNotes: RelatedItem[];
  habits: RelatedItem[];
}

/** Additive connected fields on existing DTOs (spec: DTO additions). */
export type TaskX = TaskDto & {
  areaId?: string | null;
  area?: AreaSummary | null;
  inboxAt?: string | null;
  project?: { id: string; name: string } | null;
  goal?: { id: string; title: string } | null;
};
export type ProjectX = ProjectDto & {
  areaId?: string | null;
  area?: AreaSummary | null;
  goal?: { id: string; title: string } | null;
  spendByCurrency?: {
    currency: string;
    incomeTotal: string;
    expenseTotal: string;
    netTotal: string;
  }[];
};
export type GoalX = GoalDto & {
  areaId?: string | null;
  area?: AreaSummary | null;
  linkedHabits?: { id: string; title: string; consistency30d: number | null }[];
  milestones: readonly (GoalDto['milestones'][number] & { order?: number })[];
};
export type HabitX = HabitWithScheduleDto & {
  areaId?: string | null;
  area?: AreaSummary | null;
  goalId?: string | null;
  goal?: { id: string; title: string } | null;
};
export type NoteX = NoteDto & {
  areaId?: string | null;
  area?: AreaSummary | null;
  inboxAt?: string | null;
};
export type TransactionX = TransactionDto & {
  projectId?: string | null;
  project?: { id: string; name: string } | null;
};
export type SavingsX = SavingsTargetDto & {
  goalId?: string | null;
  goal?: { id: string; title: string } | null;
};

export type DashboardX = HomeDashboardDto & {
  financeByCurrency?: { currency: string; income: string; expense: string; net: string }[];
  inboxCount?: number;
  organizeCount?: number;
  recentActivity?: { type: string; id: string; title: string; updatedAt: string }[];
};

/** Where an entity opens. Finance records live on the finances page. */
export function entityHref(type: string, id: string): string {
  switch (type) {
    case 'task':
      return `/tasks/${id}`;
    case 'project':
      return `/projects/${id}`;
    case 'goal':
      return `/goals/${id}`;
    case 'habit':
      return `/habits/${id}`;
    case 'note':
      return `/notes/${id}`;
    case 'area':
      return `/areas/${id}`;
    case 'savingsTarget':
    case 'transaction':
    case 'category':
      return '/finances';
    default:
      return '/';
  }
}

/** List page (with its quick-add) for creating an entity in context. */
export function entityCreateHref(type: string): string {
  switch (type) {
    case 'task':
      return '/tasks?quickAdd=task';
    case 'project':
      return '/projects?quickAdd=project';
    case 'goal':
      return '/goals?quickAdd=goal';
    case 'habit':
      return '/habits';
    case 'note':
      return '/notes/new';
    case 'area':
      return '/areas';
    case 'savingsTarget':
    case 'transaction':
    case 'category':
      return '/finances';
    default:
      return '/';
  }
}

export const AREA_COLORS = ['blue', 'green', 'amber', 'purple', 'teal', 'red'] as const;
export const AREA_ICONS = [
  'heart',
  'briefcase',
  'home',
  'book',
  'wallet',
  'flame',
  'sparkles',
  'users',
] as const;

/** Tile class for an area colour tag; unknown tags fall back to blue. */
export function areaTileClass(colorTag: string | null | undefined): string {
  const color = AREA_COLORS.includes(colorTag as (typeof AREA_COLORS)[number])
    ? colorTag
    : 'blue';
  return `ui-tile ui-tile--${color}`;
}

type Params = Record<string, string | number | boolean | undefined>;

export const connectedApi = {
  options(type: EntityType, q: string, page: number, limit = 20): Promise<OptionsResponse> {
    return apiClient.get<OptionsResponse>('/api/entities/options', {
      params: { type, q: q || undefined, page, limit } as Params,
    });
  },
  related(entityType: string, entityId: string, limit = 10): Promise<RelatedResponse> {
    const plural: Record<string, string> = {
      task: 'tasks',
      project: 'projects',
      goal: 'goals',
      habit: 'habits',
      note: 'notes',
    };
    return apiClient.get<RelatedResponse>(
      `/api/${plural[entityType] ?? entityType}/${entityId}/related`,
      { params: { limit } }
    );
  },
  areas: {
    list(includeArchived = false): Promise<LifeArea[]> {
      return apiClient.get<LifeArea[]>('/api/life-areas', {
        params: includeArchived ? { includeArchived: true } : undefined,
      });
    },
    create(input: { name: string; colorTag?: string | null; iconTag?: string | null; sortOrder?: number }): Promise<LifeArea> {
      return apiClient.post<LifeArea>('/api/life-areas', input);
    },
    update(
      id: string,
      input: { name?: string; colorTag?: string | null; iconTag?: string | null; sortOrder?: number; archived?: boolean }
    ): Promise<LifeArea> {
      return apiClient.patch<LifeArea>(`/api/life-areas/${id}`, input);
    },
    archive(id: string): Promise<unknown> {
      return apiClient.delete(`/api/life-areas/${id}`);
    },
    hardDelete(id: string): Promise<unknown> {
      return apiClient.delete(`/api/life-areas/${id}`, { params: { hard: true } });
    },
    overview(id: string): Promise<AreaOverview> {
      return apiClient.get<AreaOverview>(`/api/life-areas/${id}/overview`);
    },
  },
  inbox: {
    list(): Promise<{ count: number; items: InboxItem[] }> {
      return apiClient.get('/api/inbox');
    },
    process(input: {
      entityType: 'task' | 'note';
      entityId: string;
      action: 'remove' | 'complete' | 'archive' | 'schedule' | 'link' | 'convert';
      dueDate?: string;
      projectId?: string;
      goalId?: string;
      areaId?: string;
    }): Promise<unknown> {
      return apiClient.post('/api/inbox/process', input);
    },
  },
  organize: {
    suggestions(): Promise<{ total: number; groups: OrganizeGroup[] }> {
      return apiClient.get('/api/organize/suggestions');
    },
    dismiss(input: { ruleId: string; entityType: string; entityId: string }): Promise<unknown> {
      return apiClient.post('/api/organize/dismissals', input);
    },
    undismiss(input: { ruleId: string; entityType: string; entityId: string }): Promise<unknown> {
      return apiClient.delete('/api/organize/dismissals', { body: input });
    },
  },
  calendar(from: string, to: string): Promise<{ from: string; to: string; items: CalendarItem[] }> {
    return apiClient.get('/api/calendar', { params: { from, to } });
  },
  search(q: string, perType = 6): Promise<{ query: string; total: number; groups: { type: string; items: SearchItem[] }[]; results: SearchItem[] }> {
    return apiClient.get('/api/search', { params: { q, perType } });
  },
  searchRecent(): Promise<{ items: SearchItem[] }> {
    return apiClient.get('/api/search/recent');
  },
  /** Patch a link field on any entity (null clears). */
  patchEntity(entityType: string, id: string, body: Record<string, unknown>): Promise<unknown> {
    const path: Record<string, string> = {
      task: `/api/tasks/${id}`,
      project: `/api/projects/${id}`,
      goal: `/api/goals/${id}`,
      habit: `/api/habits/${id}`,
      note: `/api/notes/${id}`,
      transaction: `/api/finances/transactions/${id}`,
      savingsTarget: `/api/finances/savings-targets/${id}`,
    };
    return apiClient.patch(path[entityType] ?? `/api/${entityType}/${id}`, body);
  },
  goalMilestone: {
    update(
      goalId: string,
      milestoneId: string,
      input: { title?: string; targetDate?: string | null; targetValue?: number | null; isCompleted?: boolean; order?: number }
    ): Promise<unknown> {
      return apiClient.patch(`/api/goals/${goalId}/milestones/${milestoneId}`, input);
    },
    remove(goalId: string, milestoneId: string): Promise<unknown> {
      return apiClient.delete(`/api/goals/${goalId}/milestones/${milestoneId}`);
    },
  },
};

/**
 * Link-field knowledge for RelatedItems remove/add: given the page entity and
 * a related group, which field on which record carries the link. Returns null
 * when the link cannot be edited from here (e.g. records, checklist).
 */
export function linkFieldFor(
  pageType: string,
  groupKey: string
): { on: 'page' | 'item'; field: string; itemType: EntityType } | null {
  const table: Record<string, Record<string, { on: 'page' | 'item'; field: string; itemType: EntityType }>> = {
    task: {
      project: { on: 'page', field: 'projectId', itemType: 'project' },
      goal: { on: 'page', field: 'goalId', itemType: 'goal' },
      area: { on: 'page', field: 'areaId', itemType: 'area' },
      notes: { on: 'item', field: 'taskId', itemType: 'note' },
    },
    project: {
      goal: { on: 'page', field: 'goalId', itemType: 'goal' },
      area: { on: 'page', field: 'areaId', itemType: 'area' },
      tasks: { on: 'item', field: 'projectId', itemType: 'task' },
      notes: { on: 'item', field: 'projectId', itemType: 'note' },
      transactions: { on: 'item', field: 'projectId', itemType: 'transaction' as EntityType },
    },
    goal: {
      area: { on: 'page', field: 'areaId', itemType: 'area' },
      projects: { on: 'item', field: 'goalId', itemType: 'project' },
      tasks: { on: 'item', field: 'goalId', itemType: 'task' },
      habits: { on: 'item', field: 'goalId', itemType: 'habit' },
      notes: { on: 'item', field: 'goalId', itemType: 'note' },
      savingsTargets: { on: 'item', field: 'goalId', itemType: 'savingsTarget' },
    },
    habit: {
      goal: { on: 'page', field: 'goalId', itemType: 'goal' },
      area: { on: 'page', field: 'areaId', itemType: 'area' },
      replacement: { on: 'page', field: 'replacementHabitId', itemType: 'habit' },
      notes: { on: 'item', field: 'habitDefinitionId', itemType: 'note' },
    },
    note: {
      area: { on: 'page', field: 'areaId', itemType: 'area' },
      parent: { on: 'page', field: 'parent', itemType: 'project' },
    },
  };
  return table[pageType]?.[groupKey] ?? null;
}

/** Note parent link fields by parent entity type. */
export const NOTE_PARENT_FIELD: Record<string, string> = {
  task: 'taskId',
  project: 'projectId',
  goal: 'goalId',
  habit: 'habitDefinitionId',
};
