// Life OS — Authentication & System Validation Schemas
// Standards: NFR-VAL-001, NFR-VAL-002, NFR-SEC-001, NFR-SEC-002

import { z } from 'zod';
import { localeSchema } from '../common/preferences';
import { supportedCurrencySchema } from '../common/currency';

/**
 * Validates password byte length against bcrypt's 72-byte UTF-8 limit.
 * Using TextEncoder guarantees platform independence across Node, browser, and React Native.
 */
function isWithinBcryptByteLimit(password: string): boolean {
  return new TextEncoder().encode(password).length <= 72;
}

export const registerSchema = z
  .object({
    email: z
      .string({ required_error: 'VALIDATION_REQUIRED_FIELD' })
      .trim()
      .email({ message: 'VALIDATION_INVALID_EMAIL' })
      .max(255, { message: 'VALIDATION_STRING_TOO_LONG' })
      .toLowerCase(),
    password: z
      .string({ required_error: 'VALIDATION_REQUIRED_FIELD' })
      .min(8, { message: 'VALIDATION_PASSWORD_TOO_SHORT' })
      .refine(isWithinBcryptByteLimit, {
        message: 'VALIDATION_PASSWORD_EXCEEDS_BCRYPT_LIMIT',
      }),
    name: z
      .string()
      .trim()
      .min(1, { message: 'VALIDATION_STRING_EMPTY' })
      .max(100, { message: 'VALIDATION_STRING_TOO_LONG' })
      .optional(),
    locale: localeSchema.optional(),
    defaultCurrency: supportedCurrencySchema.optional(),
  })
  .strip();

export const loginSchema = z
  .object({
    email: z
      .string({ required_error: 'VALIDATION_REQUIRED_FIELD' })
      .trim()
      .email({ message: 'VALIDATION_INVALID_EMAIL' })
      .toLowerCase(),
    password: z
      .string({ required_error: 'VALIDATION_REQUIRED_FIELD' })
      .min(1, { message: 'VALIDATION_PASSWORD_REQUIRED' })
      .refine(isWithinBcryptByteLimit, {
        message: 'VALIDATION_PASSWORD_EXCEEDS_BCRYPT_LIMIT',
      }),
  })
  .strip();

export type RegisterSchemaInput = z.infer<typeof registerSchema>;
export type LoginSchemaInput = z.infer<typeof loginSchema>;
