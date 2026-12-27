// Life OS — Connected System contracts (Life Areas, Inbox, Related Items,
// Search v2, Organize, Calendar). Deterministic only: AI lives solely inside
// Smart Capture (ADR-0002). Relationships are user-selected, never inferred.

import type { ISODateString, ISODateTimeString, UUID } from '../common/types';

export interface AreaSummary {
  readonly id: UUID;
  readonly name: string;
  readonly colorTag?: string | null;
  readonly iconTag?: string | null;
}

export interface LifeArea {
  readonly id: UUID;
  readonly userId: UUID;
  readonly name: string;
  readonly colorTag?: string | null;
  readonly iconTag?: string | null;
  readonly sortOrder: number;
  readonly archivedAt?: ISODateTimeString | null;
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
  readonly counts?: { readonly tasks: number; readonly projects: number; readonly goals: number; readonly habits: number; readonly notes: number };
}

export interface CreateLifeAreaInput {
  readonly name: string;
  readonly colorTag?: string | null;
  readonly iconTag?: string | null;
  readonly sortOrder?: number;
}
export interface UpdateLifeAreaInput {
  readonly name?: string;
  readonly colorTag?: string | null;
  readonly iconTag?: string | null;
  readonly sortOrder?: number;
  readonly archived?: boolean;
}

export const SUGGESTED_LIFE_AREAS = ['Personal', 'Work', 'Health', 'Learning', 'Finance', 'Family', 'Business'] as const;

export type EntityType = 'task' | 'project' | 'goal' | 'habit' | 'note' | 'savingsTarget' | 'transaction' | 'category' | 'area' | 'milestone' | 'checklistItem';

export interface EntitySummary {
  readonly type: EntityType;
  readonly id: UUID;
  readonly title: string;
  /** Code or date string, never prose; clients localize. */
  readonly meta?: string | null;
  /** Context label (project/goal/area name) as stored by the user. */
  readonly context?: string | null;
  readonly updatedAt?: ISODateTimeString;
}

export interface RelatedGroup {
  readonly key: string;
  readonly count: number;
  readonly items: readonly EntitySummary[];
}
export interface RelatedItemsDto {
  readonly entityType: EntityType;
  readonly entityId: UUID;
  readonly groups: readonly RelatedGroup[];
}

export interface LifeAreaOverviewDto {
  readonly area: LifeArea;
  readonly counts: { readonly tasks: number; readonly projects: number; readonly goals: number; readonly habits: number; readonly notes: number };
  readonly todayTasks: readonly EntitySummary[];
  readonly activeGoals: readonly EntitySummary[];
  readonly activeProjects: readonly EntitySummary[];
  readonly recentNotes: readonly EntitySummary[];
  readonly habits: readonly EntitySummary[];
}

/** Inbox membership is explicit and user-controlled (inboxAt set on purpose).
 * A deliberately unlinked record is NOT in the inbox. */
export interface InboxItemDto {
  readonly type: 'task' | 'note';
  readonly id: UUID;
  readonly title: string;
  readonly createdAt: ISODateTimeString;
  readonly inboxAt: ISODateTimeString;
  readonly meta?: string | null;
}
export interface InboxDto { readonly count: number; readonly items: readonly InboxItemDto[] }
export type InboxAction = 'remove' | 'complete' | 'archive' | 'schedule' | 'link' | 'convert';
export interface ProcessInboxInput {
  readonly entityType: 'task' | 'note';
  readonly entityId: UUID;
  readonly action: InboxAction;
  readonly dueDate?: ISODateString | null;
  readonly projectId?: UUID | null;
  readonly goalId?: UUID | null;
  readonly areaId?: UUID | null;
}

export interface SearchGroupDto { readonly type: EntityType; readonly items: readonly EntitySummary[] }
export interface SearchV2ResponseDto {
  readonly query: string;
  readonly total: number;
  readonly groups: readonly SearchGroupDto[];
  readonly results: readonly EntitySummary[];
}
export interface RecentRecordsDto { readonly items: readonly EntitySummary[] }

export const ORGANIZE_RULE_IDS = [
  'task-no-context', 'project-no-goal', 'goal-no-support', 'habit-no-goal',
  'note-unlinked-old', 'record-no-area', 'inbox-stale', 'milestone-overdue',
  'goal-inactive', 'possible-duplicate', 'category-duplicate-name', 'savings-stale',
] as const;
export type OrganizeRuleId = (typeof ORGANIZE_RULE_IDS)[number];

export interface OrganizeSuggestionDto {
  readonly ruleId: OrganizeRuleId;
  readonly entityType: EntityType;
  readonly entityId: UUID;
  readonly title: string;
  readonly ageDays: number;
  readonly reasonKey: string;
}
export interface OrganizeSuggestionsDto {
  readonly total: number;
  readonly groups: readonly { readonly ruleId: OrganizeRuleId; readonly count: number; readonly items: readonly OrganizeSuggestionDto[] }[];
}
export interface DismissOrganizeInput {
  readonly ruleId: OrganizeRuleId;
  readonly entityType: EntityType;
  readonly entityId: UUID;
}

export interface CalendarItemDto {
  readonly type: EntityType;
  readonly id: UUID;
  readonly title: string;
  readonly date: ISODateString;
  readonly kind: 'due' | 'target' | 'milestone' | 'habit';
  readonly meta?: string | null;
}
export interface CalendarDto {
  readonly from: ISODateString;
  readonly to: ISODateString;
  readonly items: readonly CalendarItemDto[];
}

export interface EntityOptionDto { readonly id: UUID; readonly title: string; readonly context?: string | null }
export interface EntityOptionsDto {
  readonly items: readonly EntityOptionDto[];
  readonly total: number; readonly page: number; readonly limit: number; readonly hasMore: boolean;
}

export interface CurrencyTotalsDto {
  readonly currency: string;
  readonly incomeTotal: string;
  readonly expenseTotal: string;
  readonly netTotal: string;
}

/**
 * Deterministic Arabic-aware search normalization: strip diacritics/tatweel,
 * fold ة→ه, ى→ي, إ/أ/آ→ا, ؤ→و, ئ→ي, Arabic-Indic digits→Latin, lowercase,
 * collapse whitespace. Used for search matching and duplicate detection only.
 */
export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFKC')
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Rank: 0 prefix, 1 substring, 2 no match. Both sides normalized. */
export function searchRank(title: string, query: string): 0 | 1 | 2 {
  const t = normalizeSearchText(title);
  const q = normalizeSearchText(query);
  if (!q) return 2;
  if (t.startsWith(q)) return 0;
  if (t.includes(q)) return 1;
  return 2;
}
