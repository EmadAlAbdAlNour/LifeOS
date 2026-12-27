// Life OS — Goal Validation Schemas
// Standards: FR-GOAL-001 through FR-GOAL-007, NFR-VAL-001, NFR-VAL-002

import { GOAL_METRIC_TYPES, GOAL_STATUSES } from '@lifeos/contracts';
import { z } from 'zod';
import { areaIdFilterSchema, booleanQuerySchema, isoDateSchema, paginationParamsSchema, searchQuerySchema, uuidSchema } from '../common/primitives';

export const goalMetricTypeSchema = z.enum(GOAL_METRIC_TYPES, {
  errorMap: () => ({ message: 'VALIDATION_INVALID_GOAL_METRIC_TYPE' }),
});

export const goalStatusSchema = z.enum(GOAL_STATUSES, {
  errorMap: () => ({ message: 'VALIDATION_INVALID_GOAL_STATUS' }),
});

export const createGoalMilestoneSchema = z
  .object({
    title: z.string().trim().min(1, { message: 'VALIDATION_TITLE_REQUIRED' }).max(255),
    targetDate: isoDateSchema.nullable().optional(),
    targetValue: z.coerce.number().nullable().optional(),
    isCompleted: z.boolean().default(false),
  })
  .strip();

export const updateGoalMilestoneSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
    targetDate: isoDateSchema.nullable().optional(),
    targetValue: z.coerce.number().nullable().optional(),
    isCompleted: z.boolean().optional(),
    order: z.coerce.number().int().min(0).optional(),
  })
  .strip();

export const createGoalSchema = z
  .object({
    title: z
      .string({ required_error: 'VALIDATION_TITLE_REQUIRED' })
      .trim()
      .min(1, { message: 'VALIDATION_TITLE_REQUIRED' })
      .max(255, { message: 'VALIDATION_TITLE_TOO_LONG' }),
    description: z.string().trim().max(5000).nullable().optional(),
    category: z.string().trim().max(100).nullable().optional(),
    targetDate: isoDateSchema.nullable().optional(),
    metricType: goalMetricTypeSchema,
    initialValue: z.coerce.number().default(0),
    currentValue: z.coerce.number().default(0),
    targetValue: z.coerce.number().nullable().optional(),
    unit: z.string().trim().max(50).nullable().optional(),
    status: goalStatusSchema.default('ACTIVE'),
    areaId: uuidSchema.nullable().optional(),
    milestones: z.array(createGoalMilestoneSchema).default([]),
  })
  .strip()
  .superRefine((data, ctx) => {
    if (data.metricType === 'NUMERIC') {
      if (typeof data.targetValue !== 'number' || Number.isNaN(data.targetValue)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'VALIDATION_TARGET_VALUE_REQUIRED_FOR_NUMERIC_GOAL',
          path: ['targetValue'],
        });
        return;
      }
      if (data.targetValue === data.initialValue) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'VALIDATION_TARGET_CANNOT_EQUAL_INITIAL',
          path: ['targetValue'],
        });
      }
    }
  });

export const updateGoalSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    category: z.string().trim().max(100).nullable().optional(),
    targetDate: isoDateSchema.nullable().optional(),
    initialValue: z.coerce.number().optional(),
    currentValue: z.coerce.number().optional(),
    targetValue: z.coerce.number().nullable().optional(),
    unit: z.string().trim().max(50).nullable().optional(),
    status: goalStatusSchema.optional(),
    areaId: uuidSchema.nullable().optional(),
  })
  .strip()
  .superRefine((data, ctx) => {
    if (
      typeof data.targetValue === 'number' &&
      typeof data.initialValue === 'number' &&
      data.targetValue === data.initialValue
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'VALIDATION_TARGET_CANNOT_EQUAL_INITIAL',
        path: ['targetValue'],
      });
    }
  });

export const goalQueryFilterSchema = paginationParamsSchema
  .extend({
    status: z.union([goalStatusSchema, z.array(goalStatusSchema)]).optional(),
    metricType: goalMetricTypeSchema.optional(),
    category: z.string().optional(),
    areaId: areaIdFilterSchema,
    search: searchQuerySchema,
    includeArchived: booleanQuerySchema,
  })
  .strip();
