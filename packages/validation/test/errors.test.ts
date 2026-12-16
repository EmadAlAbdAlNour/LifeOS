import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createValidationErrorResponse, formatZodError } from '../src/common/errors';
import { createTransactionSchema } from '../src/finances';

describe('Validation Error Formatting & Localization Envelopes (NFR-VAL-003, NFR-ERR-001)', () => {
  it('formats Zod issues into structured ApiErrorDetail objects with messageKey and field', () => {
    const testSchema = z.object({
      title: z.string().min(3, { message: 'VALIDATION_TITLE_MIN_3' }),
      count: z.number().max(10, { message: 'VALIDATION_COUNT_MAX_10' }),
    });

    const result = testSchema.safeParse({ title: 'ab', count: 15 });
    expect(result.success).toBe(false);
    if (!result.success) {
      const details = formatZodError(result.error);
      expect(details.length).toBe(2);

      expect(details[0]).toMatchObject({
        field: 'title',
        messageKey: 'VALIDATION_TITLE_MIN_3',
      });

      expect(details[1]).toMatchObject({
        field: 'count',
        messageKey: 'VALIDATION_COUNT_MAX_10',
        params: {
          max: 10,
        },
      });
    }
  });

  it('generates unified ApiErrorResponse envelope from ZodError', () => {
    const res = createTransactionSchema.safeParse({
      amount: '-5.00',
      currency: 'INVALID_CURRENCY',
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      const envelope = createValidationErrorResponse(res.error);
      expect(envelope.success).toBe(false);
      expect(envelope.error.code).toBe('VALIDATION_ERROR');
      expect(envelope.error.message).toBe('One or more fields failed validation.');
      expect(Array.isArray(envelope.error.details)).toBe(true);
      expect(envelope.error.details!.length).toBeGreaterThan(0);
    }
  });
});
