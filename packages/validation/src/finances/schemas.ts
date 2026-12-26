// Life OS — Personal Finances Validation Schemas
// Standards: FR-FIN-001 through FR-FIN-012, AGENTS.md §5, NFR-VAL-001, NFR-VAL-002

import { TRANSACTION_TYPES } from '@lifeos/contracts';
import { z } from 'zod';
import { supportedCurrencySchema } from '../common/currency';
import { nonNegativeDecimalAmountSchema, positiveDecimalAmountSchema } from '../common/money';
import { isoDateSchema, paginationParamsSchema, uuidSchema } from '../common/primitives';

export const transactionTypeSchema = z.enum(TRANSACTION_TYPES, {
  errorMap: () => ({ message: 'VALIDATION_INVALID_TRANSACTION_TYPE' }),
});

export const yearMonthSchema = z
  .string({ required_error: 'VALIDATION_REQUIRED' })
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'VALIDATION_INVALID_YEAR_MONTH' });

export const createCategorySchema = z
  .object({
    name: z
      .string({ required_error: 'VALIDATION_NAME_REQUIRED' })
      .trim()
      .min(1, { message: 'VALIDATION_NAME_REQUIRED' })
      .max(100),
    type: transactionTypeSchema,
    parentCategoryId: uuidSchema.nullable().optional(),
    icon: z.string().trim().max(50).nullable().optional(),
    color: z.string().trim().max(50).nullable().optional(),
  })
  .strip();

export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    parentCategoryId: uuidSchema.nullable().optional(),
    icon: z.string().trim().max(50).nullable().optional(),
    color: z.string().trim().max(50).nullable().optional(),
  })
  .strip();

export const createTransactionSchema = z
  .object({
    date: isoDateSchema,
    amount: positiveDecimalAmountSchema,
    currency: supportedCurrencySchema,
    type: transactionTypeSchema,
    categoryId: uuidSchema,
    projectId: uuidSchema.nullable().optional(),
    accountId: uuidSchema.nullable().optional(),
    paymentMethod: z.string().trim().max(50).nullable().optional(),
    description: z.string().trim().max(1000).nullable().optional(),
  })
  .strip();

export const updateTransactionSchema = z
  .object({
    date: isoDateSchema.optional(),
    amount: positiveDecimalAmountSchema.optional(),
    currency: supportedCurrencySchema.optional(),
    type: transactionTypeSchema.optional(),
    categoryId: uuidSchema.optional(),
    projectId: uuidSchema.nullable().optional(),
    accountId: uuidSchema.nullable().optional(),
    paymentMethod: z.string().trim().max(50).nullable().optional(),
    description: z.string().trim().max(1000).nullable().optional(),
  })
  .strip();

export const setBudgetSchema = z
  .object({
    categoryId: uuidSchema,
    currency: supportedCurrencySchema,
    month: yearMonthSchema,
    amount: positiveDecimalAmountSchema,
    warningThreshold: z.coerce.number().int().min(1).max(100).default(80),
    criticalThreshold: z.coerce.number().int().min(1).max(200).default(100),
  })
  .strip();

export const createSavingsTargetSchema = z
  .object({
    title: z
      .string({ required_error: 'VALIDATION_TITLE_REQUIRED' })
      .trim()
      .min(1, { message: 'VALIDATION_TITLE_REQUIRED' })
      .max(255),
    currency: supportedCurrencySchema,
    targetAmount: positiveDecimalAmountSchema,
    currentAmount: nonNegativeDecimalAmountSchema.default('0.00'),
    targetDate: isoDateSchema.nullable().optional(),
    goalId: uuidSchema.nullable().optional(),
  })
  .strip();

export const updateSavingsTargetSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
    targetAmount: positiveDecimalAmountSchema.optional(),
    currentAmount: nonNegativeDecimalAmountSchema.optional(),
    targetDate: isoDateSchema.nullable().optional(),
    goalId: uuidSchema.nullable().optional(),
  })
  .strip();

export const transactionQueryFilterSchema = paginationParamsSchema
  .extend({
    currency: supportedCurrencySchema.optional(),
    type: transactionTypeSchema.optional(),
    categoryId: uuidSchema.optional(),
    projectId: uuidSchema.optional(),
    startDate: isoDateSchema.optional(),
    endDate: isoDateSchema.optional(),
  })
  .strip();
