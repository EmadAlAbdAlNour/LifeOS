// Life OS — Monetary Validation Schemas
// Precision: NUMERIC(14, 2) (12 integer digits + up to 2 decimal places = max 999,999,999,999.99)
// Floating point types are prohibited; amounts are validated as exact decimal strings.

import { parseToCents } from '@lifeos/contracts';
import { z } from 'zod';
import { supportedCurrencySchema } from './currency';

// Matches 1 to 12 integer digits with optional 1 or 2 decimal digits
const DECIMAL_STRING_REGEX = /^\d{1,12}(?:\.\d{1,2})?$/;
const SIGNED_DECIMAL_STRING_REGEX = /^[+-]?\d{1,12}(?:\.\d{1,2})?$/;

/**
 * Validates a positive monetary decimal string (> 0.00).
 * Standard: FR-FIN-002
 */
export const positiveDecimalAmountSchema = z
  .string({ required_error: 'VALIDATION_REQUIRED' })
  .trim()
  .regex(DECIMAL_STRING_REGEX, {
    message: 'VALIDATION_INVALID_DECIMAL_FORMAT',
  })
  .refine(
    (val) => {
      try {
        const cents = parseToCents(val);
        return cents > 0n;
      } catch {
        return false;
      }
    },
    {
      message: 'VALIDATION_AMOUNT_MUST_BE_POSITIVE',
    }
  );

/**
 * Validates a non-negative monetary decimal string (>= 0.00).
 */
export const nonNegativeDecimalAmountSchema = z
  .string({ required_error: 'VALIDATION_REQUIRED' })
  .trim()
  .regex(DECIMAL_STRING_REGEX, {
    message: 'VALIDATION_INVALID_DECIMAL_FORMAT',
  })
  .refine(
    (val) => {
      try {
        const cents = parseToCents(val);
        return cents >= 0n;
      } catch {
        return false;
      }
    },
    {
      message: 'VALIDATION_AMOUNT_MUST_BE_NON_NEGATIVE',
    }
  );

/**
 * Validates an arbitrary signed monetary decimal string (e.g., net balances).
 */
export const signedDecimalAmountSchema = z
  .string({ required_error: 'VALIDATION_REQUIRED' })
  .trim()
  .regex(SIGNED_DECIMAL_STRING_REGEX, {
    message: 'VALIDATION_INVALID_DECIMAL_FORMAT',
  })
  .refine(
    (val) => {
      try {
        parseToCents(val);
        return true;
      } catch {
        return false;
      }
    },
    {
      message: 'VALIDATION_INVALID_DECIMAL_RANGE',
    }
  );

/**
 * Composite Money schema combining amount string and currency whitelist.
 */
export const moneySchema = z
  .object({
    amount: positiveDecimalAmountSchema,
    currency: supportedCurrencySchema,
  })
  .strip();
