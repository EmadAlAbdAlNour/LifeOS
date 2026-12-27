// Life OS — Common Primitive Validation Schemas

import { z } from 'zod';

export const uuidSchema = z
  .string({ required_error: 'VALIDATION_REQUIRED' })
  .uuid({ message: 'VALIDATION_INVALID_UUID' });

export const isoDateSchema = z
  .string({ required_error: 'VALIDATION_REQUIRED' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'VALIDATION_INVALID_ISO_DATE' });

export const isoDateTimeSchema = z
  .string({ required_error: 'VALIDATION_REQUIRED' })
  .datetime({ message: 'VALIDATION_INVALID_ISO_DATETIME' });

export const paginationParamsSchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  cursor: z.string().optional(),
});

export const booleanQuerySchema = z
  .union([z.boolean(), z.enum(['true', 'false']).transform((val) => val === 'true')])
  .optional();

/** Life Area filter: a UUID, or 'none' for records without an area. */
export const areaIdFilterSchema = z.union([uuidSchema, z.literal('none')]).optional();
export const searchQuerySchema = z.string().trim().max(120).optional();
