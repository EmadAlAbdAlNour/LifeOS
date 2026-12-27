// Life OS — Project Validation Schemas
// Standards: FR-PROJ-001 through FR-PROJ-007, NFR-VAL-001, NFR-VAL-002

import { PROJECT_STATUSES } from '@lifeos/contracts';
import { z } from 'zod';
import { booleanQuerySchema, isoDateSchema, paginationParamsSchema, uuidSchema, areaIdFilterSchema, searchQuerySchema } from '../common/primitives';

export const projectStatusSchema = z.enum(PROJECT_STATUSES, {
  errorMap: () => ({ message: 'VALIDATION_INVALID_PROJECT_STATUS' }),
});

export const createMilestoneSchema = z
  .object({
    title: z
      .string({ required_error: 'VALIDATION_TITLE_REQUIRED' })
      .trim()
      .min(1, { message: 'VALIDATION_TITLE_REQUIRED' })
      .max(255),
    targetDate: isoDateSchema.nullable().optional(),
    isCompleted: z.boolean().default(false),
    order: z.coerce.number().int().min(0).default(0),
  })
  .strip();

export const updateMilestoneSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
    targetDate: isoDateSchema.nullable().optional(),
    isCompleted: z.boolean().optional(),
    order: z.coerce.number().int().min(0).optional(),
  })
  .strip();

export const createProjectSchema = z
  .object({
    name: z
      .string({ required_error: 'VALIDATION_NAME_REQUIRED' })
      .trim()
      .min(1, { message: 'VALIDATION_NAME_REQUIRED' })
      .max(255, { message: 'VALIDATION_NAME_TOO_LONG' }),
    description: z.string().trim().max(5000).nullable().optional(),
    status: projectStatusSchema.default('PLANNING'),
    targetDate: isoDateSchema.nullable().optional(),
    colorTag: z.string().trim().max(50).nullable().optional(),
    iconTag: z.string().trim().max(50).nullable().optional(),
    goalId: uuidSchema.nullable().optional(),
    areaId: uuidSchema.nullable().optional(),
    milestones: z.array(createMilestoneSchema).default([]),
  })
  .strip();

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(255).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    status: projectStatusSchema.optional(),
    targetDate: isoDateSchema.nullable().optional(),
    colorTag: z.string().trim().max(50).nullable().optional(),
    iconTag: z.string().trim().max(50).nullable().optional(),
    goalId: uuidSchema.nullable().optional(),
    areaId: uuidSchema.nullable().optional(),
  })
  .strip();

export const projectQueryFilterSchema = paginationParamsSchema
  .extend({
    status: z.union([projectStatusSchema, z.array(projectStatusSchema)]).optional(),
    goalId: uuidSchema.optional(),
    areaId: areaIdFilterSchema,
    search: searchQuerySchema,
    includeArchived: booleanQuerySchema,
  })
  .strip();
