import { describe, expect, it } from 'vitest';
import {
  createTaskSchema,
  taskQueryFilterSchema,
  taskRecurrenceRuleSchema,
  updateTaskSchema,
} from '../src/tasks';

describe('Task Validation Schemas (packages/validation)', () => {
  const validUUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

  describe('createTaskSchema', () => {
    it('accepts a valid minimal task', () => {
      const data = createTaskSchema.parse({
        title: 'Review quarterly goals',
      });
      expect(data.title).toBe('Review quarterly goals');
      expect(data.priority).toBe('P3_MEDIUM');
      expect(data.status).toBe('TODO');
      expect(data.checklist).toEqual([]);
      expect(data.isPinnedForToday).toBe(false);
    });

    it('accepts a fully populated task with recurrence, checklist, and associations', () => {
      const full = createTaskSchema.parse({
        title: 'Weekly team sync',
        description: 'Coordinate cross-functional deliverables',
        priority: 'P1_URGENT',
        status: 'IN_PROGRESS',
        dueDate: '2026-10-30',
        dueTime: '14:30',
        timezone: 'Asia/Damascus',
        projectId: validUUID,
        goalId: validUUID,
        recurrenceRule: {
          frequency: 'WEEKLY',
          interval: 1,
          daysOfWeek: [1, 3], // Mon, Wed
        },
        checklist: [
          { title: 'Prepare agenda', isCompleted: true, order: 0 },
          { title: 'Send invite', isCompleted: false, order: 1 },
        ],
        isPinnedForToday: true,
      });

      expect(full.priority).toBe('P1_URGENT');
      expect(full.status).toBe('IN_PROGRESS');
      expect(full.recurrenceRule?.frequency).toBe('WEEKLY');
      expect(full.checklist.length).toBe(2);
      expect(full.isPinnedForToday).toBe(true);
    });

    it('strips extraneous unrecognized properties (NFR-VAL-002)', () => {
      const parsed = createTaskSchema.parse({
        title: 'Task with extra payload',
        maliciousField: 'exploit',
        sqlInjectionAttempt: 'DROP TABLE tasks;',
      } as any);

      expect((parsed as any).maliciousField).toBeUndefined();
      expect((parsed as any).sqlInjectionAttempt).toBeUndefined();
    });

    it('rejects tasks with empty or whitespace-only titles', () => {
      expect(() => createTaskSchema.parse({ title: '' })).toThrow();
      expect(() => createTaskSchema.parse({ title: '   ' })).toThrow();
    });

    it('rejects invalid priorities and statuses', () => {
      expect(() =>
        createTaskSchema.parse({ title: 'Task', priority: 'P9_UNKNOWN' as any })
      ).toThrow();
      expect(() =>
        createTaskSchema.parse({ title: 'Task', status: 'WAITING' as any })
      ).toThrow();
    });

    it('rejects invalid due dates and times', () => {
      expect(() => createTaskSchema.parse({ title: 'Task', dueDate: '30-10-2026' })).toThrow();
      expect(() => createTaskSchema.parse({ title: 'Task', dueTime: '25:00' })).toThrow();
      expect(() => createTaskSchema.parse({ title: 'Task', dueTime: '12:65' })).toThrow();
    });
  });

  describe('taskRecurrenceRuleSchema', () => {
    it('accepts daily, weekly, monthly, and yearly recurrence rules', () => {
      const daily = taskRecurrenceRuleSchema.parse({ frequency: 'DAILY' });
      expect(daily.frequency).toBe('DAILY');
      expect(daily.interval).toBe(1);

      const weekly = taskRecurrenceRuleSchema.parse({
        frequency: 'WEEKLY',
        interval: 2,
        daysOfWeek: [1, 5],
      });
      expect(weekly.interval).toBe(2);
      expect(weekly.daysOfWeek).toEqual([1, 5]);
    });

    it('rejects recurrence intervals less than 1', () => {
      expect(() =>
        taskRecurrenceRuleSchema.parse({ frequency: 'DAILY', interval: 0 })
      ).toThrow();
      expect(() =>
        taskRecurrenceRuleSchema.parse({ frequency: 'DAILY', interval: -1 })
      ).toThrow();
    });
  });

  describe('updateTaskSchema', () => {
    it('accepts partial updates', () => {
      const partial = updateTaskSchema.parse({
        status: 'DONE',
        isPinnedForToday: false,
      });
      expect(partial.status).toBe('DONE');
      expect(partial.isPinnedForToday).toBe(false);
      expect(partial.title).toBeUndefined();
    });
  });

  describe('taskQueryFilterSchema', () => {
    it('accepts valid query filters', () => {
      const filter = taskQueryFilterSchema.parse({
        status: 'TODO',
        priority: 'P1_URGENT',
        dueDate: '2026-10-28',
        isPinnedForToday: 'true',
        page: '1',
        limit: '20',
      });
      expect(filter.status).toBe('TODO');
      expect(filter.isPinnedForToday).toBe(true);
      expect(filter.page).toBe(1);
      expect(filter.limit).toBe(20);
    });
  });
});
