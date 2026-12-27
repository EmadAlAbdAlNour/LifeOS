// Life OS — Connected System validation (Life Areas, Inbox, Organize, Calendar)
import { ORGANIZE_RULE_IDS } from '@lifeos/contracts';
import { z } from 'zod';
import { isoDateSchema, paginationParamsSchema, uuidSchema } from '../common/primitives';

export const createLifeAreaSchema = z.object({
  name: z.string({ required_error: 'VALIDATION_TITLE_REQUIRED' }).trim().min(1, { message: 'VALIDATION_TITLE_REQUIRED' }).max(80),
  colorTag: z.string().trim().max(50).nullable().optional(),
  iconTag: z.string().trim().max(50).nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
}).strip();

export const updateLifeAreaSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  colorTag: z.string().trim().max(50).nullable().optional(),
  iconTag: z.string().trim().max(50).nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
  archived: z.boolean().optional(),
}).strip();

export const processInboxSchema = z.object({
  entityType: z.enum(['task', 'note']),
  entityId: uuidSchema,
  action: z.enum(['remove', 'complete', 'archive', 'schedule', 'link', 'convert']),
  dueDate: isoDateSchema.nullable().optional(),
  projectId: uuidSchema.nullable().optional(),
  goalId: uuidSchema.nullable().optional(),
  areaId: uuidSchema.nullable().optional(),
}).strip();

export const dismissOrganizeSchema = z.object({
  ruleId: z.enum(ORGANIZE_RULE_IDS),
  entityType: z.enum(['task', 'project', 'goal', 'habit', 'note', 'savingsTarget', 'category']),
  entityId: uuidSchema,
}).strip();

export const calendarQuerySchema = z.object({
  from: isoDateSchema,
  to: isoDateSchema,
}).strip().refine((d) => d.from <= d.to, { message: 'VALIDATION_INVALID_DATE_RANGE', path: ['to'] });

export const entityOptionsQuerySchema = paginationParamsSchema.extend({
  type: z.enum(['task', 'project', 'goal', 'habit', 'note', 'area', 'category', 'savingsTarget']),
  q: z.string().trim().max(120).optional(),
}).strip();

export const searchQueryParamsSchema = z.object({
  q: z.string().trim().max(200).optional().default(''),
  perType: z.coerce.number().int().min(1).max(25).optional(),
}).strip();
