import { describe, expect, it } from 'vitest';
import { createTaskSchema, updateTaskSchema } from '../src/tasks';
import { createProjectSchema, updateProjectSchema } from '../src/projects';
import { createGoalSchema, updateGoalSchema } from '../src/goals';
import { createHabitDefinitionSchema, updateHabitDefinitionSchema } from '../src/habits';
import { createTransactionSchema, updateTransactionSchema } from '../src/finances';
import { createNoteSchema, updateNoteSchema } from '../src/notes';
import { updateUserPreferencesSchema } from '../src/user';

describe('Zod Unknown-Field Behavior & Mass Assignment Protection (NFR-VAL-002)', () => {
  const privilegedPayload = {
    isAdmin: true,
    userId: 'malicious-injected-user-id',
    role: 'superadmin',
    isSuperuser: true,
    permissions: ['all', 'root'],
    createdAt: '1970-01-01T00:00:00.000Z',
    id: 'spoofed-id',
  };

  it('strips privileged and unexpected fields from createTaskSchema and updateTaskSchema', () => {
    const parsedCreate = createTaskSchema.parse({
      title: 'Valid Task Title',
      ...privilegedPayload,
    });
    expect(parsedCreate.title).toBe('Valid Task Title');
    expect((parsedCreate as any).isAdmin).toBeUndefined();
    expect((parsedCreate as any).userId).toBeUndefined();
    expect((parsedCreate as any).role).toBeUndefined();
    expect((parsedCreate as any).isSuperuser).toBeUndefined();
    expect((parsedCreate as any).permissions).toBeUndefined();
    expect((parsedCreate as any).id).toBeUndefined();

    const parsedUpdate = updateTaskSchema.parse({
      title: 'Updated Task Title',
      ...privilegedPayload,
    });
    expect(parsedUpdate.title).toBe('Updated Task Title');
    expect((parsedUpdate as any).isAdmin).toBeUndefined();
    expect((parsedUpdate as any).userId).toBeUndefined();
  });

  it('strips privileged and unexpected fields from createProjectSchema and updateProjectSchema', () => {
    const parsedCreate = createProjectSchema.parse({
      name: 'Life OS Core',
      ...privilegedPayload,
    });
    expect(parsedCreate.name).toBe('Life OS Core');
    expect((parsedCreate as any).isAdmin).toBeUndefined();
    expect((parsedCreate as any).userId).toBeUndefined();

    const parsedUpdate = updateProjectSchema.parse({
      name: 'Life OS Renovated',
      ...privilegedPayload,
    });
    expect(parsedUpdate.name).toBe('Life OS Renovated');
    expect((parsedUpdate as any).isAdmin).toBeUndefined();
  });

  it('strips privileged and unexpected fields from createGoalSchema and updateGoalSchema', () => {
    const parsedCreate = createGoalSchema.parse({
      title: 'Run 100km',
      metricType: 'NUMERIC',
      initialValue: 0,
      targetValue: 100,
      ...privilegedPayload,
    });
    expect(parsedCreate.title).toBe('Run 100km');
    expect((parsedCreate as any).isAdmin).toBeUndefined();
    expect((parsedCreate as any).userId).toBeUndefined();

    const parsedUpdate = updateGoalSchema.parse({
      currentValue: 25,
      ...privilegedPayload,
    });
    expect(parsedUpdate.currentValue).toBe(25);
    expect((parsedUpdate as any).isAdmin).toBeUndefined();
  });

  it('strips privileged and unexpected fields from createHabitDefinitionSchema', () => {
    const parsed = createHabitDefinitionSchema.parse({
      title: 'Daily Deep Work',
      type: 'POSITIVE',
      frequencyType: 'DAILY',
      ...privilegedPayload,
    });
    expect(parsed.title).toBe('Daily Deep Work');
    expect((parsed as any).isAdmin).toBeUndefined();
    expect((parsed as any).userId).toBeUndefined();
  });

  it('strips privileged and unexpected fields from createTransactionSchema and updateTransactionSchema', () => {
    const parsedCreate = createTransactionSchema.parse({
      date: '2026-10-28',
      amount: '150.00',
      currency: 'USD',
      type: 'EXPENSE',
      categoryId: 'c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
      ...privilegedPayload,
    });
    expect(parsedCreate.amount).toBe('150.00');
    expect(parsedCreate.currency).toBe('USD');
    expect((parsedCreate as any).isAdmin).toBeUndefined();
    expect((parsedCreate as any).userId).toBeUndefined();

    const parsedUpdate = updateTransactionSchema.parse({
      amount: '200.00',
      ...privilegedPayload,
    });
    expect(parsedUpdate.amount).toBe('200.00');
    expect((parsedUpdate as any).isAdmin).toBeUndefined();
  });

  it('strips privileged and unexpected fields from createNoteSchema and updateNoteSchema', () => {
    const parsedCreate = createNoteSchema.parse({
      title: 'Architecture Reflections',
      ...privilegedPayload,
    });
    expect(parsedCreate.title).toBe('Architecture Reflections');
    expect((parsedCreate as any).isAdmin).toBeUndefined();
    expect((parsedCreate as any).userId).toBeUndefined();

    const parsedUpdate = updateNoteSchema.parse({
      title: 'Updated Note',
      ...privilegedPayload,
    });
    expect(parsedUpdate.title).toBe('Updated Note');
    expect((parsedUpdate as any).isAdmin).toBeUndefined();
  });

  it('strips privileged and unexpected fields from updateUserPreferencesSchema', () => {
    const parsed = updateUserPreferencesSchema.parse({
      theme: 'DARK',
      locale: 'ar',
      ...privilegedPayload,
    });
    expect(parsed.theme).toBe('DARK');
    expect(parsed.locale).toBe('ar');
    expect((parsed as any).isAdmin).toBeUndefined();
    expect((parsed as any).userId).toBeUndefined();
    expect((parsed as any).role).toBeUndefined();
  });
});

