// Life OS Mobile — edit form conversions
// Standards: FR-TASK-002, FR-NOTE-002, FR-FIN-002
//
// The rules worth pinning down are the ones a phone gets wrong quietly: an
// emptied field must clear the stored value rather than write "", a cleared
// repeat must remove the rule, and money must stay a decimal string.

import { describe, it, expect } from 'vitest';
import type {
  GoalDto,
  HabitWithScheduleDto,
  NoteDto,
  ProjectDto,
  TaskDto,
  TransactionDto,
} from '@lifeos/contracts';
import {
  formatAmount,
  goalDraftFrom,
  goalUpdateFrom,
  habitDraftFrom,
  habitUpdateFrom,
  noteDraftFrom,
  noteUpdateFrom,
  parseTags,
  projectDraftFrom,
  projectUpdateFrom,
  taskDraftFrom,
  taskUpdateFrom,
  transactionDraftFrom,
  transactionUpdateFrom,
} from '../src/lib/edit-forms';

const task = (over: Partial<TaskDto> = {}): TaskDto =>
  ({
    id: 't-1',
    title: 'Ship the receipt',
    description: 'one line',
    priority: 'P2_HIGH',
    status: 'TODO',
    dueDate: '2026-12-20T00:00:00.000Z',
    recurrenceRule: { frequency: 'WEEKLY', interval: 1 },
    checklist: [],
    ...over,
  }) as unknown as TaskDto;

describe('task edit drafts', () => {
  it('reads an existing task into the form', () => {
    expect(taskDraftFrom(task())).toEqual({
      title: 'Ship the receipt',
      description: 'one line',
      priority: 'P2_HIGH',
      recurrence: 'WEEKLY',
      dueDate: '2026-12-20',
      project: { id: null, title: null },
      goal: { id: null, title: null },
      area: { id: null, title: null },
      inInbox: false,
    });
  });

  it('treats an empty description and date as cleared, not as empty strings', () => {
    const patch = taskUpdateFrom({
      title: '  Ship the receipt  ',
      description: '   ',
      priority: 'P3_MEDIUM',
      recurrence: '',
      dueDate: '',
      project: { id: 'p-1', title: 'LifeOS' },
      goal: { id: null, title: null },
      area: { id: 'a-1', title: 'Work' },
      inInbox: true,
    });

    expect(patch).toEqual({
      title: 'Ship the receipt',
      description: null,
      priority: 'P3_MEDIUM',
      dueDate: null,
      recurrenceRule: null,
      projectId: 'p-1',
      goalId: null,
      areaId: 'a-1',
      inInbox: true,
    });
  });

  it('keeps a typed date and a chosen repeat', () => {
    const patch = taskUpdateFrom({
      ...taskDraftFrom(task()),
      title: 'Ship',
      description: 'detail',
      priority: 'P1_URGENT',
      recurrence: 'MONTHLY',
      dueDate: '2027-01-05',
    });

    expect(patch.dueDate).toBe('2027-01-05');
    expect(patch.recurrenceRule).toEqual({ frequency: 'MONTHLY', interval: 1 });
  });

  it('drops a date that is not a calendar date', () => {
    expect(taskUpdateFrom({ ...taskDraftFrom(task()), dueDate: 'next friday' }).dueDate).toBeNull();
  });
});

describe('note edit drafts', () => {
  const note = (over: Partial<NoteDto> = {}): NoteDto =>
    ({
      id: 'n-1',
      title: 'Idea',
      content: '# Heading\nbody',
      tags: ['idea', 'finance'],
      isPinned: false,
      isArchived: false,
      ...over,
    }) as unknown as NoteDto;

  it('round-trips the tags field', () => {
    expect(noteDraftFrom(note()).tags).toBe('idea, finance');
  });

  it('deduplicates and trims tags, and ignores empty entries', () => {
    expect(parseTags(' idea , finance ,idea, , ')).toEqual(['idea', 'finance']);
    expect(parseTags('')).toEqual([]);
    expect(parseTags(' , , ')).toEqual([]);
  });

  it('keeps note content exactly as typed', () => {
    const patch = noteUpdateFrom({ ...noteDraftFrom(note()), title: ' Idea ', content: '  indented line\n\nnext', tags: 'a' });
    expect(patch.title).toBe('Idea');
    expect(patch.content).toBe('  indented line\n\nnext');
    expect(patch.tags).toEqual(['a']);
  });
});

describe('project edit drafts', () => {
  const project = (over: Partial<ProjectDto> = {}): ProjectDto =>
    ({
      id: 'p-1',
      name: 'LifeOS',
      description: null,
      status: 'ACTIVE',
      targetDate: null,
      milestones: [],
      progressPercentage: 0,
      ...over,
    }) as unknown as ProjectDto;

  it('reads a project with no description or date', () => {
    expect(projectDraftFrom(project())).toEqual({
      name: 'LifeOS',
      description: '',
      targetDate: '',
      status: 'ACTIVE',
      goal: { id: null, title: null },
      area: { id: null, title: null },
    });
  });

  it('sends a cleared target date as null', () => {
    const patch = projectUpdateFrom({
      ...projectDraftFrom(project()),
      name: 'LifeOS',
      description: '',
      targetDate: '',
      status: 'ON_HOLD',
    });
    expect(patch.targetDate).toBeNull();
    expect(patch.description).toBeNull();
    expect(patch.status).toBe('ON_HOLD');
  });
});

describe('goal edit drafts', () => {
  const goal = (over: Partial<GoalDto> = {}): GoalDto =>
    ({
      id: 'g-1',
      title: 'Read 24 books',
      category: 'Personal growth',
      metricType: 'NUMERIC',
      status: 'ACTIVE',
      initialValue: 0,
      currentValue: 6,
      targetValue: 24,
      unit: 'books',
      targetDate: null,
      milestones: [],
      progressPercentage: 25,
      ...over,
    }) as unknown as GoalDto;

  it('reads numbers into the form as text, with the goal status', () => {
    const draft = goalDraftFrom(goal());
    expect(draft.targetValue).toBe('24');
    expect(draft.currentValue).toBe('6');
    expect(draft.unit).toBe('books');
    expect(draft.status).toBe('ACTIVE');
  });

  it('carries a status change through the patch', () => {
    expect(goalUpdateFrom({ ...goalDraftFrom(goal()), status: 'COMPLETED' }).status).toBe(
      'COMPLETED'
    );
  });

  it('omits a number that was cleared instead of sending NaN', () => {
    const patch = goalUpdateFrom({ ...goalDraftFrom(goal()), targetValue: '', currentValue: '  ' });
    expect(patch.targetValue).toBeUndefined();
    expect(patch.currentValue).toBeUndefined();
    expect('targetValue' in patch).toBe(true);
  });

  it('parses a typed target and clears an emptied category', () => {
    const patch = goalUpdateFrom({ ...goalDraftFrom(goal()), targetValue: '30', category: ' ' });
    expect(patch.targetValue).toBe(30);
    expect(patch.category).toBeNull();
  });
});

describe('habit edit drafts', () => {
  const habit = (over: Partial<HabitWithScheduleDto> = {}): HabitWithScheduleDto =>
    ({
      id: 'h-1',
      title: 'Walk after dinner',
      type: 'POSITIVE',
      desiredOutcome: 'clear head',
      cues: null,
      consequences: null,
      isArchived: false,
      isPaused: false,
      ...over,
    }) as unknown as HabitWithScheduleDto;

  it('reads a habit and sends empty notes as null', () => {
    expect(habitDraftFrom(habit()).desiredOutcome).toBe('clear head');
    const patch = habitUpdateFrom({
      ...habitDraftFrom(habit()),
      title: 'Walk after dinner',
      desiredOutcome: 'clear head',
      cues: '',
      consequences: '  ',
    });
    expect(patch).toEqual({
      title: 'Walk after dinner',
      desiredOutcome: 'clear head',
      cues: null,
      consequences: null,
      goalId: null,
      areaId: null,
      replacementHabitId: null,
    });
  });
});

describe('transaction edit drafts', () => {
  const tx = (over: Partial<TransactionDto> = {}): TransactionDto =>
    ({
      id: 'x-1',
      date: '2026-12-02',
      amount: '120.50',
      currency: 'EGP',
      type: 'EXPENSE',
      categoryId: 'c-1',
      description: 'groceries',
      ...over,
    }) as unknown as TransactionDto;

  it('reads a transaction into the form', () => {
    expect(transactionDraftFrom(tx())).toEqual({
      type: 'EXPENSE',
      amount: '120.50',
      description: 'groceries',
      categoryId: 'c-1',
      date: '2026-12-02',
      currency: 'EGP',
      project: { id: null, title: null },
    });
  });

  it('keeps money as a two-decimal string', () => {
    expect(formatAmount('12.5')).toBe('12.50');
    expect(formatAmount(' 7 ')).toBe('7.00');
    expect(formatAmount('120.505')).toBe('120.51');
  });

  it('sends the currency the row belongs to, and a cleared description as null', () => {
    const patch = transactionUpdateFrom({
      ...transactionDraftFrom(tx()),
      amount: '99',
      description: '   ',
      type: 'INCOME',
    });
    expect(patch).toEqual({
      type: 'INCOME',
      amount: '99.00',
      currency: 'EGP',
      description: null,
      categoryId: 'c-1',
      date: '2026-12-02',
      projectId: null,
    });
  });
});
