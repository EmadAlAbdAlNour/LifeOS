// Life OS — Habit Validation Schemas
// Standards: FR-HABIT-001 through FR-HABIT-015, AGENTS.md §4, NFR-VAL-001, NFR-VAL-002

import { HABIT_FREQUENCIES, HABIT_RECORD_TYPES, HABIT_TYPES, TIMES_OF_DAY } from '@lifeos/contracts';
import { z } from 'zod';
import { booleanQuerySchema, isoDateTimeSchema, paginationParamsSchema, uuidSchema, areaIdFilterSchema, searchQuerySchema } from '../common/primitives';

export const habitTypeSchema = z.enum(HABIT_TYPES, {
  errorMap: () => ({ message: 'VALIDATION_INVALID_HABIT_TYPE' }),
});

export const habitFrequencySchema = z.enum(HABIT_FREQUENCIES, {
  errorMap: () => ({ message: 'VALIDATION_INVALID_HABIT_FREQUENCY' }),
});

export const timeOfDaySchema = z.enum(TIMES_OF_DAY, {
  errorMap: () => ({ message: 'VALIDATION_INVALID_TIME_OF_DAY' }),
});

export const habitRecordTypeSchema = z.enum(HABIT_RECORD_TYPES, {
  errorMap: () => ({ message: 'VALIDATION_INVALID_HABIT_RECORD_TYPE' }),
});

export const setHabitScheduleSchema = z
  .object({
    frequency: habitFrequencySchema,
    targetDaysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).nullable().optional(),
    targetCountPerPeriod: z.coerce.number().int().positive().nullable().optional(),
    preferredTimeOfDay: timeOfDaySchema.nullable().optional(),
  })
  .strip()
  .refine(
    (data) => {
      if (data.frequency === 'SPECIFIC_DAYS') {
        return Array.isArray(data.targetDaysOfWeek) && data.targetDaysOfWeek.length > 0;
      }
      return true;
    },
    {
      message: 'VALIDATION_DAYS_REQUIRED_FOR_SPECIFIC_DAYS_SCHEDULE',
      path: ['targetDaysOfWeek'],
    }
  )
  .refine(
    (data) => {
      if (data.frequency === 'TARGET_COUNT_PER_WEEK') {
        return typeof data.targetCountPerPeriod === 'number' && data.targetCountPerPeriod > 0;
      }
      return true;
    },
    {
      message: 'VALIDATION_TARGET_COUNT_REQUIRED_FOR_WEEKLY_TARGET',
      path: ['targetCountPerPeriod'],
    }
  );

export const createHabitDefinitionSchema = z
  .object({
    title: z
      .string({ required_error: 'VALIDATION_TITLE_REQUIRED' })
      .trim()
      .min(1, { message: 'VALIDATION_TITLE_REQUIRED' })
      .max(255, { message: 'VALIDATION_TITLE_TOO_LONG' }),
    type: habitTypeSchema,
    desiredOutcome: z.string().trim().max(1000).nullable().optional(),
    cues: z.string().trim().max(2000).nullable().optional(),
    consequences: z.string().trim().max(2000).nullable().optional(),
    replacementHabitId: uuidSchema.nullable().optional(),
    goalId: uuidSchema.nullable().optional(),
    areaId: uuidSchema.nullable().optional(),
    schedule: setHabitScheduleSchema.optional(),
  })
  .strip();

export const updateHabitDefinitionSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
    desiredOutcome: z.string().trim().max(1000).nullable().optional(),
    cues: z.string().trim().max(2000).nullable().optional(),
    consequences: z.string().trim().max(2000).nullable().optional(),
    replacementHabitId: uuidSchema.nullable().optional(),
    goalId: uuidSchema.nullable().optional(),
    areaId: uuidSchema.nullable().optional(),
    isArchived: z.boolean().optional(),
    isPaused: z.boolean().optional(),
    schedule: setHabitScheduleSchema.optional(),
  })
  .strip();

export const createHabitRecordSchema = z
  .object({
    habitDefinitionId: uuidSchema,
    timestamp: isoDateTimeSchema.optional(),
    recordType: habitRecordTypeSchema,
    emotionalState: z.string().trim().max(255).nullable().optional(),
    contextNote: z.string().trim().max(2000).nullable().optional(),
    recoveryAction: z.string().trim().max(2000).nullable().optional(),
  })
  .strip();

export const habitQueryFilterSchema = paginationParamsSchema
  .extend({
    type: habitTypeSchema.optional(),
    goalId: uuidSchema.optional(),
    areaId: areaIdFilterSchema,
    search: searchQuerySchema,
    isArchived: booleanQuerySchema,
    isPaused: booleanQuerySchema,
  })
  .strip();

export const habitRecordQueryFilterSchema = paginationParamsSchema
  .extend({
    habitDefinitionId: uuidSchema.optional(),
    startDate: isoDateTimeSchema.optional(),
    endDate: isoDateTimeSchema.optional(),
    recordType: habitRecordTypeSchema.optional(),
  })
  .strip();
