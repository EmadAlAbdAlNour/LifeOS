// Life OS Mobile — Connected LifeOS shared types and helpers
//
// The coordinator builds the backend/shared contracts concurrently to the
// frozen spec; until those types land in @lifeos/contracts the mobile app
// carries the spec shapes locally here. Everything is additive: DTO fields
// are read through these optional shapes, so older payloads (and the offline
// cache) keep rendering.

export type EntityType =
  | 'task'
  | 'project'
  | 'goal'
  | 'habit'
  | 'note'
  | 'savingsTarget'
  | 'transaction'
  | 'milestone'
  | 'checklistItem'
  | 'area'
  | 'category';

export type PickerType = 'task' | 'project' | 'goal' | 'habit' | 'note' | 'area' | 'category' | 'savingsTarget';

export interface AreaRef {
  readonly id: string;
  readonly name: string;
  readonly colorTag?: string | null;
  readonly iconTag?: string | null;
}

export interface LifeArea extends AreaRef {
  readonly sortOrder?: number;
  readonly archivedAt?: string | null;
  readonly counts?: { readonly tasks: number; readonly projects: number; readonly goals: number; readonly habits: number; readonly notes: number };
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

export interface CreateAreaInput {
  readonly name: string;
  readonly colorTag?: string | null;
  readonly iconTag?: string | null;
  readonly sortOrder?: number;
}

export interface UpdateAreaInput {
  readonly name?: string;
  readonly colorTag?: string | null;
  readonly iconTag?: string | null;
  readonly sortOrder?: number;
  readonly archived?: boolean;
}

/** Additive connected fields a DTO may carry (spec: DTO additions). */
export interface ConnectedFields {
  readonly areaId?: string | null;
  readonly area?: AreaRef | null;
  readonly inboxAt?: string | null;
  readonly goalId?: string | null;
  readonly goal?: { readonly id: string; readonly title: string } | null;
  readonly projectId?: string | null;
  readonly project?: { readonly id: string; readonly name: string } | null;
  readonly linkedHabits?: readonly {
    readonly id: string;
    readonly title: string;
    readonly consistency30d: number | null;
  }[];
  readonly spendByCurrency?: readonly CurrencySpend[];
}

export interface CurrencySpend {
  readonly currency: string;
  readonly incomeTotal: string;
  readonly expenseTotal: string;
  readonly netTotal: string;
}

export const connectedOf = (dto: unknown): ConnectedFields =>
  (dto ?? {}) as ConnectedFields;

export interface RelatedItem {
  readonly type: EntityType;
  readonly id: string;
  readonly title: string;
  readonly meta?: string | null;
  readonly context?: string | null;
}

export interface RelatedGroup {
  readonly key: string;
  readonly count: number;
  readonly items: readonly RelatedItem[];
}

export interface RelatedResponse {
  readonly entityType: string;
  readonly entityId: string;
  readonly groups: readonly RelatedGroup[];
}

export interface EntityOption {
  readonly id: string;
  readonly title: string;
  readonly context?: string | null;
}

export interface EntityOptionsResponse {
  readonly items: readonly EntityOption[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly hasMore: boolean;
}

export interface AreaOverview {
  readonly area: LifeArea;
  readonly counts: {
    readonly tasks: number;
    readonly projects: number;
    readonly goals: number;
    readonly habits: number;
    readonly notes: number;
  };
  readonly todayTasks: readonly RelatedItem[];
  readonly activeGoals: readonly RelatedItem[];
  readonly activeProjects: readonly RelatedItem[];
  readonly recentNotes: readonly RelatedItem[];
  readonly habits: readonly RelatedItem[];
}

export interface InboxItem {
  readonly type: 'task' | 'note';
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
  readonly inboxAt?: string | null;
  readonly meta?: string | null;
}

export interface InboxResponse {
  readonly count: number;
  readonly items: readonly InboxItem[];
}

export type InboxAction = 'remove' | 'complete' | 'archive' | 'schedule' | 'link' | 'convert';

export interface InboxProcessInput {
  readonly entityType: 'task' | 'note';
  readonly entityId: string;
  readonly action: InboxAction;
  readonly dueDate?: string;
  readonly projectId?: string;
  readonly goalId?: string;
  readonly areaId?: string;
}

export interface OrganizeItem {
  readonly ruleId: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly title: string;
  readonly ageDays?: number;
  readonly reasonKey: string;
}

export interface OrganizeResponse {
  readonly total: number;
  readonly groups: readonly {
    readonly ruleId: string;
    readonly count: number;
    readonly items: readonly OrganizeItem[];
  }[];
}

export interface CalendarItem {
  readonly type: string;
  readonly id: string;
  readonly title: string;
  readonly date: string;
  readonly kind: 'due' | 'target' | 'milestone' | 'habit';
  readonly meta?: string | null;
}

export interface CalendarResponse {
  readonly from: string;
  readonly to: string;
  readonly items: readonly CalendarItem[];
}

export interface SearchGroup {
  readonly type: string;
  readonly items: readonly RelatedItem[];
}

export interface SearchGroupedResponse {
  readonly query: string;
  readonly total: number;
  readonly groups: readonly SearchGroup[];
  readonly results?: readonly RelatedItem[];
}

export interface DashboardExtras {
  readonly financeByCurrency?: readonly {
    readonly currency: string;
    readonly income?: string;
    readonly expense?: string;
    readonly net?: string;
    readonly incomeTotal?: string;
    readonly expenseTotal?: string;
    readonly netTotal?: string;
  }[];
  readonly inboxCount?: number;
  readonly organizeCount?: number;
  readonly recentActivity?: readonly {
    readonly type: string;
    readonly id: string;
    readonly title: string;
    readonly updatedAt: string;
  }[];
}

export const PLURAL: Record<string, string> = {
  task: 'tasks',
  project: 'projects',
  goal: 'goals',
  habit: 'habits',
  note: 'notes',
};

/** Where a record opens. Null when it has no page of its own. */
export function routeForEntity(type: string, id: string): string | null {
  switch (type) {
    case 'task':
      return `/task/${id}`;
    case 'project':
      return `/project/${id}`;
    case 'goal':
      return `/goal/${id}`;
    case 'habit':
      return `/habit/${id}`;
    case 'note':
      return `/note/${id}`;
    case 'area':
      return `/more/area/${id}`;
    case 'savingsTarget':
    case 'transaction':
    case 'category':
      return '/more/finances';
    default:
      return null;
  }
}

/** Area colour tags map onto the design tones; unknown tags stay accent. */
export type AreaTone = 'accent' | 'success' | 'warning' | 'teal' | 'purple' | 'danger';
export function areaTone(colorTag?: string | null): AreaTone {
  switch ((colorTag ?? '').toLowerCase()) {
    case 'green':
    case 'success':
      return 'success';
    case 'amber':
    case 'yellow':
    case 'orange':
    case 'warning':
      return 'warning';
    case 'teal':
    case 'cyan':
      return 'teal';
    case 'purple':
    case 'violet':
      return 'purple';
    case 'red':
    case 'danger':
    case 'pink':
      return 'danger';
    default:
      return 'accent';
  }
}

export const AREA_COLORS = ['blue', 'green', 'amber', 'teal', 'purple', 'red'] as const;
export const AREA_ICONS = ['heart', 'briefcase', 'users', 'wallet', 'book', 'home', 'sparkles', 'compass'] as const;

export const SUGGESTED_AREAS: readonly { key: string; colorTag: string; iconTag: string }[] = [
  { key: 'health', colorTag: 'green', iconTag: 'heart' },
  { key: 'work', colorTag: 'blue', iconTag: 'briefcase' },
  { key: 'family', colorTag: 'amber', iconTag: 'users' },
  { key: 'money', colorTag: 'teal', iconTag: 'wallet' },
  { key: 'learning', colorTag: 'purple', iconTag: 'book' },
  { key: 'home', colorTag: 'red', iconTag: 'home' },
];

/**
 * A decimal string printed for a person. The string stays the value; Number
 * is only the display conversion, per currency, never mixed.
 */
export function formatMoney(value: string | number | null | undefined, currency: string, locale: 'en' | 'ar'): string {
  if (value === null || value === undefined || value === '') return '—';
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return `${value} ${currency}`;
  try {
    return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
      numberingSystem: 'latn',
      maximumFractionDigits: currency === 'SYP' && Number.isInteger(numeric) ? 0 : 2,
    }).format(numeric);
  } catch {
    return `${value} ${currency}`;
  }
}

/** Context names for a list row: project · goal · area, whichever exist. */
export function contextMeta(dto: unknown): string | null {
  const fields = connectedOf(dto);
  const parts = [fields.project?.name, fields.goal?.title, fields.area?.name].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/* ------------------------------------------------------------ calendar */

export const isoDay = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const addDays = (date: Date, days: number): Date => {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
};

/** The first day of the week containing `date`, honouring weekStartsOn. */
export function startOfWeek(date: Date, weekStartsOn: number): Date {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const shift = (day.getDay() - weekStartsOn + 7) % 7;
  return addDays(day, -shift);
}

/** Six week rows covering a month, starting on weekStartsOn. */
export function monthGrid(year: number, month: number, weekStartsOn: number): Date[] {
  const first = startOfWeek(new Date(year, month, 1), weekStartsOn);
  return Array.from({ length: 42 }, (_, index) => addDays(first, index));
}
