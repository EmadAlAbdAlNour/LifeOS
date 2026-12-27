// Life OS — Notes Validation Schemas
// Standards: FR-NOTE-001 through FR-NOTE-006, NFR-VAL-001, NFR-VAL-002

import { NOTE_PARENT_TYPES } from '@lifeos/contracts';
import { z } from 'zod';
import { booleanQuerySchema, paginationParamsSchema, uuidSchema, areaIdFilterSchema } from '../common/primitives';

export const noteParentTypeSchema = z.enum(NOTE_PARENT_TYPES, {
  errorMap: () => ({ message: 'VALIDATION_INVALID_NOTE_PARENT_TYPE' }),
});

interface NoteParentFields {
  parentType?: string | null;
  taskId?: string | null;
  projectId?: string | null;
  goalId?: string | null;
  habitDefinitionId?: string | null;
}

function validateNoteParentRelationships(data: NoteParentFields, ctx: z.RefinementCtx): void {
  const parentIdMap: Record<string, string | null | undefined> = {
    TASK: data.taskId,
    PROJECT: data.projectId,
    GOAL: data.goalId,
    HABIT: data.habitDefinitionId,
  };

  const activeParents = Object.entries(parentIdMap).filter(
    ([, id]) => typeof id === 'string' && id.trim().length > 0
  );

  // Constraint: A note cannot simultaneously reference multiple parent entities
  if (activeParents.length > 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'VALIDATION_NOTE_MULTIPLE_PARENTS',
      path: ['taskId'],
    });
    return;
  }

  // Constraint: NoteParentType agreement with the selected parent ID
  if (data.parentType) {
    const expectedId = parentIdMap[data.parentType];
    if (!expectedId || expectedId.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'VALIDATION_NOTE_PARENT_TYPE_MISMATCH',
        path: ['parentType'],
      });
    }
  } else if (activeParents.length === 1 && data.parentType === null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'VALIDATION_NOTE_PARENT_TYPE_MISMATCH',
      path: ['parentType'],
    });
  }
}

export const createNoteSchema = z
  .object({
    title: z
      .string({ required_error: 'VALIDATION_TITLE_REQUIRED' })
      .trim()
      .min(1, { message: 'VALIDATION_TITLE_REQUIRED' })
      .max(255, { message: 'VALIDATION_TITLE_TOO_LONG' }),
    content: z.string().default(''),
    tags: z.array(z.string().trim().min(1).max(50)).default([]),
    parentType: noteParentTypeSchema.nullable().optional(),
    taskId: uuidSchema.nullable().optional(),
    projectId: uuidSchema.nullable().optional(),
    goalId: uuidSchema.nullable().optional(),
    habitDefinitionId: uuidSchema.nullable().optional(),
    areaId: uuidSchema.nullable().optional(),
    inInbox: z.boolean().optional(),
    isPinned: z.boolean().default(false),
  })
  .strip()
  .superRefine(validateNoteParentRelationships);

export const updateNoteSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
    content: z.string().optional(),
    tags: z.array(z.string().trim().min(1).max(50)).optional(),
    parentType: noteParentTypeSchema.nullable().optional(),
    taskId: uuidSchema.nullable().optional(),
    projectId: uuidSchema.nullable().optional(),
    goalId: uuidSchema.nullable().optional(),
    habitDefinitionId: uuidSchema.nullable().optional(),
    areaId: uuidSchema.nullable().optional(),
    inInbox: z.boolean().optional(),
    isPinned: z.boolean().optional(),
    isArchived: z.boolean().optional(),
  })
  .strip()
  .superRefine(validateNoteParentRelationships);

export const noteQueryFilterSchema = paginationParamsSchema
  .extend({
    search: z.string().trim().optional(),
    tag: z.string().trim().optional(),
    taskId: uuidSchema.optional(),
    projectId: uuidSchema.optional(),
    goalId: uuidSchema.optional(),
    habitDefinitionId: uuidSchema.optional(),
    isPinned: booleanQuerySchema,
    isArchived: booleanQuerySchema,
    unlinkedOnly: booleanQuerySchema,
    areaId: areaIdFilterSchema,
    inInbox: booleanQuerySchema,
  })
  .strip();
