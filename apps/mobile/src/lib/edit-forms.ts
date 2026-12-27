// Life OS Mobile — form drafts for editing a row
// Standards: FR-TASK-002, FR-NOTE-002, FR-PROJ-002, FR-GOAL-002, FR-HABIT-002, FR-FIN-002
//
// Each screen's edit sheet starts from the row it was opened on and ends as the
// patch it sends. Both directions live here, in plain functions, so the
// conversion is tested once instead of trusted six times: an empty field must
// reach the API as null (clear it) rather than "" (store an empty string), and
// a cleared recurrence must arrive as null rather than being left out and
// quietly keeping the old rule.

import type {
  GoalDto,
  NoteParentType,
  SavingsTargetDto,
  GoalStatus,
  HabitWithScheduleDto,
  NoteDto,
  ProjectDto,
  ProjectStatus,
  RecurrenceFrequency,
  SupportedCurrency,
  TaskDto,
  TaskPriority,
  TransactionDto,
  TransactionType,
  UpdateGoalInput,
  UpdateHabitDefinitionInput,
  UpdateNoteInput,
  UpdateProjectInput,
  UpdateTaskInput,
  UpdateTransactionInput,
} from '@lifeos/contracts';
import { connectedOf } from './connected';

/** A chosen link in a draft: the id that saves, the title that shows. */
export interface LinkDraft {
  readonly id: string | null;
  readonly title: string | null;
}
export const emptyLink: LinkDraft = { id: null, title: null };

const trimmedOrNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

/** A date field is a YYYY-MM-DD string; empty means "no date", not "today". */
const dateOrNull = (value: string): string | null => {
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
};

const numberOrUndefined = (value: string): number | undefined => {
  const trimmed = value.trim();
  if (trimmed.length === 0) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const isoDate = (value: unknown): string => (value ? String(value).slice(0, 10) : '');

/**
 * Money reaches the API as a decimal string, never as a float. Rounding is
 * done on the digits rather than through Number#toFixed, which rounds 120.505
 * down to 120.50 because the float is really 120.50499; a typed third decimal
 * of 5 should round up, which is also how NUMERIC(14, 2) stores it.
 */
export const formatAmount = (value: string): string => {
  const raw = value.trim();
  const match = /^(-?)(\d+)(?:\.(\d*))?$/.exec(raw);
  if (!match) {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed.toFixed(2) : raw;
  }

  const sign = match[1];
  const fraction = match[3] ?? '';
  if (fraction.length <= 2) {
    return `${sign}${match[2]}.${fraction.padEnd(2, '0')}`;
  }

  const digits = (match[2] + fraction.slice(0, 2)).split('');
  if (fraction.charCodeAt(2) >= 53 /* '5' */) {
    let index = digits.length - 1;
    while (index >= 0) {
      if (digits[index] === '9') {
        digits[index] = '0';
        index -= 1;
      } else {
        digits[index] = String(Number(digits[index]) + 1);
        break;
      }
    }
    if (index < 0) digits.unshift('1');
  }

  const joined = digits.join('');
  return `${sign}${joined.slice(0, joined.length - 2)}.${joined.slice(-2)}`;
};

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export interface TaskDraft {
  readonly title: string;
  readonly description: string;
  readonly priority: TaskPriority;
  readonly recurrence: RecurrenceFrequency | '';
  readonly dueDate: string;
  readonly project: LinkDraft;
  readonly goal: LinkDraft;
  readonly area: LinkDraft;
  readonly inInbox: boolean;
}

export const taskDraftFrom = (task: TaskDto): TaskDraft => {
  const linked = connectedOf(task);
  return {
    title: task.title,
    description: task.description ?? '',
    priority: task.priority,
    recurrence: task.recurrenceRule?.frequency ?? '',
    dueDate: isoDate(task.dueDate),
    project: { id: task.projectId ?? null, title: linked.project?.name ?? null },
    goal: { id: task.goalId ?? null, title: linked.goal?.title ?? null },
    area: { id: linked.areaId ?? linked.area?.id ?? null, title: linked.area?.name ?? null },
    inInbox: !!linked.inboxAt,
  };
};

export const taskUpdateFrom = (draft: TaskDraft): UpdateTaskInput => ({
  title: draft.title.trim(),
  description: trimmedOrNull(draft.description),
  priority: draft.priority,
  dueDate: dateOrNull(draft.dueDate),
  recurrenceRule: draft.recurrence ? { frequency: draft.recurrence, interval: 1 } : null,
  projectId: draft.project.id,
  goalId: draft.goal.id,
  areaId: draft.area.id,
  inInbox: draft.inInbox,
} as UpdateTaskInput);

// ---------------------------------------------------------------------------
// Notes
// ---------------------------------------------------------------------------

export interface NoteDraft {
  readonly title: string;
  readonly content: string;
  readonly tags: string;
  readonly area: LinkDraft;
  readonly parentType: NoteParentType | null;
  readonly parent: LinkDraft;
  readonly inInbox: boolean;
}

export const noteParentOf = (note: NoteDto): { parentType: NoteParentType | null; parentId: string | null } => {
  if (note.taskId) return { parentType: 'TASK', parentId: note.taskId };
  if (note.projectId) return { parentType: 'PROJECT', parentId: note.projectId };
  if (note.goalId) return { parentType: 'GOAL', parentId: note.goalId };
  if (note.habitDefinitionId) return { parentType: 'HABIT', parentId: note.habitDefinitionId };
  return { parentType: null, parentId: null };
};

export const noteDraftFrom = (note: NoteDto): NoteDraft => {
  const linked = connectedOf(note);
  const { parentType, parentId } = noteParentOf(note);
  return {
    title: note.title,
    content: note.content ?? '',
    tags: (note.tags ?? []).join(', '),
    area: { id: linked.areaId ?? linked.area?.id ?? null, title: linked.area?.name ?? null },
    parentType,
    parent: { id: parentId, title: null },
    inInbox: !!linked.inboxAt,
  };
};

/** "idea, finance, idea" is two tags, and a trailing comma is none. */
export const parseTags = (raw: string): string[] =>
  Array.from(
    new Set(
      raw
        .split(',')
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0)
    )
  );

export const noteUpdateFrom = (draft: NoteDraft): UpdateNoteInput =>
  ({
    title: draft.title.trim(),
    content: draft.content,
    tags: parseTags(draft.tags),
    areaId: draft.area.id,
    inInbox: draft.inInbox,
    parentType: draft.parent.id ? draft.parentType : null,
    taskId: draft.parentType === 'TASK' ? draft.parent.id : null,
    projectId: draft.parentType === 'PROJECT' ? draft.parent.id : null,
    goalId: draft.parentType === 'GOAL' ? draft.parent.id : null,
    habitDefinitionId: draft.parentType === 'HABIT' ? draft.parent.id : null,
  }) as UpdateNoteInput;

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export interface ProjectDraft {
  readonly name: string;
  readonly description: string;
  readonly targetDate: string;
  readonly status: ProjectStatus;
  readonly goal: LinkDraft;
  readonly area: LinkDraft;
}

export const projectDraftFrom = (project: ProjectDto): ProjectDraft => {
  const linked = connectedOf(project);
  return {
    name: project.name,
    description: project.description ?? '',
    targetDate: isoDate(project.targetDate),
    status: project.status,
    goal: { id: project.goalId ?? null, title: linked.goal?.title ?? null },
    area: { id: linked.areaId ?? linked.area?.id ?? null, title: linked.area?.name ?? null },
  };
};

export const projectUpdateFrom = (draft: ProjectDraft): UpdateProjectInput =>
  ({
    name: draft.name.trim(),
    description: trimmedOrNull(draft.description),
    targetDate: dateOrNull(draft.targetDate),
    status: draft.status,
    goalId: draft.goal.id,
    areaId: draft.area.id,
  }) as UpdateProjectInput;

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------

export interface GoalDraft {
  readonly title: string;
  readonly category: string;
  readonly targetValue: string;
  readonly currentValue: string;
  readonly unit: string;
  readonly targetDate: string;
  readonly status: GoalStatus;
  readonly area: LinkDraft;
}

export const goalDraftFrom = (goal: GoalDto): GoalDraft => {
  const linked = connectedOf(goal);
  return {
    title: goal.title,
    category: goal.category ?? '',
    targetValue: goal.targetValue === null || goal.targetValue === undefined ? '' : String(goal.targetValue),
    currentValue:
      goal.currentValue === null || goal.currentValue === undefined ? '' : String(goal.currentValue),
    unit: goal.unit ?? '',
    targetDate: isoDate(goal.targetDate),
    status: goal.status,
    area: { id: linked.areaId ?? linked.area?.id ?? null, title: linked.area?.name ?? null },
  };
};

export const goalUpdateFrom = (draft: GoalDraft): UpdateGoalInput =>
  ({
    title: draft.title.trim(),
    category: trimmedOrNull(draft.category),
    unit: trimmedOrNull(draft.unit),
    targetDate: dateOrNull(draft.targetDate),
    targetValue: numberOrUndefined(draft.targetValue),
    currentValue: numberOrUndefined(draft.currentValue),
    status: draft.status,
    areaId: draft.area.id,
  }) as UpdateGoalInput;

// ---------------------------------------------------------------------------
// Habits
// ---------------------------------------------------------------------------

export interface HabitDraft {
  readonly title: string;
  readonly desiredOutcome: string;
  readonly cues: string;
  readonly consequences: string;
  readonly goal: LinkDraft;
  readonly area: LinkDraft;
  readonly replacement: LinkDraft;
}

export const habitDraftFrom = (habit: HabitWithScheduleDto): HabitDraft => {
  const linked = connectedOf(habit);
  return {
    title: habit.title,
    desiredOutcome: habit.desiredOutcome ?? '',
    cues: habit.cues ?? '',
    consequences: habit.consequences ?? '',
    goal: { id: linked.goalId ?? linked.goal?.id ?? null, title: linked.goal?.title ?? null },
    area: { id: linked.areaId ?? linked.area?.id ?? null, title: linked.area?.name ?? null },
    replacement: {
      id: habit.replacementHabitId ?? null,
      title: habit.replacementHabit?.title ?? null,
    },
  };
};

export const habitUpdateFrom = (draft: HabitDraft): UpdateHabitDefinitionInput =>
  ({
    title: draft.title.trim(),
    desiredOutcome: trimmedOrNull(draft.desiredOutcome),
    cues: trimmedOrNull(draft.cues),
    consequences: trimmedOrNull(draft.consequences),
    goalId: draft.goal.id,
    areaId: draft.area.id,
    replacementHabitId: draft.replacement.id,
  }) as UpdateHabitDefinitionInput;

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export interface TransactionDraft {
  readonly type: TransactionType;
  readonly amount: string;
  readonly description: string;
  readonly categoryId: string;
  readonly date: string;
  readonly currency: SupportedCurrency;
  readonly project: LinkDraft;
}

export const transactionDraftFrom = (transaction: TransactionDto): TransactionDraft => {
  const linked = connectedOf(transaction);
  return {
    type: transaction.type,
    amount: String(transaction.amount),
    description: transaction.description ?? '',
    categoryId: transaction.categoryId,
    date: isoDate(transaction.date),
    currency: transaction.currency,
    project: { id: linked.projectId ?? linked.project?.id ?? null, title: linked.project?.name ?? null },
  };
};

export const transactionUpdateFrom = (draft: TransactionDraft): UpdateTransactionInput =>
  ({
    type: draft.type,
    amount: formatAmount(draft.amount),
    currency: draft.currency,
    description: trimmedOrNull(draft.description),
    categoryId: draft.categoryId,
    date: draft.date,
    projectId: draft.project.id,
  }) as UpdateTransactionInput;

// ---------------------------------------------------------------------------
// Savings targets
// ---------------------------------------------------------------------------

export interface SavingsTargetDraft {
  readonly title: string;
  readonly targetAmount: string;
  readonly currentAmount: string;
  readonly targetDate: string;
  readonly goal: LinkDraft;
}

export const savingsTargetDraftFrom = (target: SavingsTargetDto): SavingsTargetDraft => {
  const linked = connectedOf(target);
  return {
    title: target.title,
    targetAmount: String(target.targetAmount),
    currentAmount: String(target.currentAmount),
    targetDate: isoDate(target.targetDate),
    goal: { id: linked.goalId ?? linked.goal?.id ?? null, title: linked.goal?.title ?? null },
  };
};
