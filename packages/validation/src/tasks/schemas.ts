// Life OS — Task Validation Schemas
// Standards: FR-TASK-001 through FR-TASK-008, NFR-VAL-001, NFR-VAL-002

import { RECURRENCE_FREQUENCIES, TASK_PRIORITIES, TASK_STATUSES } from '@lifeos/contracts';
import { z } from 'zod';
import { booleanQuerySchema, isoDateSchema, isoDateTimeSchema, paginationParamsSchema, uuidSchema, areaIdFilterSchema, searchQuerySchema } from '../common/primitives';

export const taskPrioritySchema = z.enum(TASK_PRIORITIES, {
  errorMap: () => ({ message: 'VALIDATION_INVALID_TASK_PRIORITY' }),
});

export const taskStatusSchema = z.enum(TASK_STATUSES, {
  errorMap: () => ({ message: 'VALIDATION_INVALID_TASK_STATUS' }),
});

export const recurrenceFrequencySchema = z.enum(RECURRENCE_FREQUENCIES, {
  errorMap: () => ({ message: 'VALIDATION_INVALID_RECURRENCE_FREQUENCY' }),
});

export const taskRecurrenceRuleSchema = z
  .object({
    frequency: recurrenceFrequencySchema,
    interval: z.coerce.number().int().min(1, { message: 'VALIDATION_INTERVAL_MIN_1' }).default(1),
    daysOfWeek: z
      .array(z.coerce.number().int().min(0).max(6))
      .optional()
      .refine(
        (days) => !days || days.length > 0,
        { message: 'VALIDATION_DAYS_OF_WEEK_REQUIRED_FOR_WEEKLY' }
      ),
    dayOfMonth: z.coerce.number().int().min(1).max(31).optional(),
    monthOfYear: z.coerce.number().int().min(1).max(12).optional(),
    endDate: isoDateTimeSchema.nullable().optional(),
    count: z.coerce.number().int().positive().nullable().optional(),
  })
  .strip();

export const checklistItemInputSchema = z
  .object({
    id: uuidSchema.optional(),
    title: z.string().trim().min(1, { message: 'VALIDATION_TITLE_REQUIRED' }).max(255),
    isCompleted: z.boolean().default(false),
    order: z.coerce.number().int().min(0).default(0),
  })
  .strip();

export const createTaskSchema = z
  .object({
    title: z
      .string({ required_error: 'VALIDATION_TITLE_REQUIRED' })
      .trim()
      .min(1, { message: 'VALIDATION_TITLE_REQUIRED' })
      .max(255, { message: 'VALIDATION_TITLE_TOO_LONG' }),
    description: z.string().trim().max(5000).nullable().optional(),
    priority: taskPrioritySchema.default('P3_MEDIUM'),
    status: taskStatusSchema.default('TODO'),
    dueDate: isoDateSchema.nullable().optional(),
    dueTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'VALIDATION_INVALID_TIME_FORMAT' })
      .nullable()
      .optional(),
    timezone: z.string().max(100).nullable().optional(),
    projectId: uuidSchema.nullable().optional(),
    goalId: uuidSchema.nullable().optional(),
    areaId: uuidSchema.nullable().optional(),
    inInbox: z.boolean().optional(),
    parentTaskId: uuidSchema.nullable().optional(),
    recurrenceRule: taskRecurrenceRuleSchema.nullable().optional(),
    checklist: z.array(checklistItemInputSchema).default([]),
    estimatedMinutes: z.coerce.number().int().min(1).max(1440).nullable().optional(),
    isPinnedForToday: z.boolean().default(false),
  })
  .strip();

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    priority: taskPrioritySchema.optional(),
    status: taskStatusSchema.optional(),
    dueDate: isoDateSchema.nullable().optional(),
    dueTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'VALIDATION_INVALID_TIME_FORMAT' })
      .nullable()
      .optional(),
    timezone: z.string().max(100).nullable().optional(),
    projectId: uuidSchema.nullable().optional(),
    goalId: uuidSchema.nullable().optional(),
    areaId: uuidSchema.nullable().optional(),
    inInbox: z.boolean().optional(),
    recurrenceRule: taskRecurrenceRuleSchema.nullable().optional(),
    checklist: z.array(checklistItemInputSchema).optional(),
    estimatedMinutes: z.coerce.number().int().min(1).max(1440).nullable().optional(),
    isPinnedForToday: z.boolean().optional(),
  })
  .strip();

export const updateChecklistItemSchema = z
  .object({
    title: z.string().trim().min(1, { message: 'VALIDATION_TITLE_REQUIRED' }).max(255).optional(),
    isCompleted: z.boolean().optional(),
    order: z.coerce.number().int().min(0).optional(),
  })
  .strip();

export const taskQueryFilterSchema = paginationParamsSchema
  .extend({
    status: z.union([taskStatusSchema, z.array(taskStatusSchema)]).optional(),
    priority: z.union([taskPrioritySchema, z.array(taskPrioritySchema)]).optional(),
    dueDate: isoDateSchema.optional(),
    dueBefore: isoDateSchema.optional(),
    dueAfter: isoDateSchema.optional(),
    projectId: uuidSchema.optional(),
    goalId: uuidSchema.optional(),
    areaId: areaIdFilterSchema,
    search: searchQuerySchema,
    inInbox: booleanQuerySchema,
    isPinnedForToday: booleanQuerySchema,
    isOverdue: booleanQuerySchema,
  })
  .strip();
