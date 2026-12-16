// Life OS — Localized Validation Error Formatting
// Standards: NFR-VAL-003, NFR-ERR-001

import type { ApiErrorDetail, ApiErrorResponse } from '@lifeos/contracts';
import { ZodError } from 'zod';

/**
 * Transforms a ZodError into an array of localized ApiErrorDetail objects.
 * Format: { field, code, messageKey, params }
 */
export function formatZodError(error: ZodError): ApiErrorDetail[] {
  return error.issues.map((issue) => {
    const field = issue.path.length > 0 ? issue.path.join('.') : undefined;
    const messageKey = issue.message.startsWith('VALIDATION_')
      ? issue.message
      : `VALIDATION_${issue.code.toUpperCase()}`;

    const params: Record<string, string | number> = {};
    if ('minimum' in issue && typeof issue.minimum === 'number') {
      params.min = issue.minimum;
    }
    if ('maximum' in issue && typeof issue.maximum === 'number') {
      params.max = issue.maximum;
    }
    if ('expected' in issue && typeof issue.expected === 'string') {
      params.expected = issue.expected;
    }
    if ('received' in issue && typeof issue.received === 'string') {
      params.received = issue.received;
    }

    return {
      field,
      code: issue.code,
      messageKey,
      ...(Object.keys(params).length > 0 ? { params } : {}),
    };
  });
}

/**
 * Creates a standard ApiErrorResponse envelope from a ZodError.
 */
export function createValidationErrorResponse(error: ZodError): ApiErrorResponse {
  const details = formatZodError(error);
  return {
    success: false,
    error: {
      code: 'VALIDATION_ERROR',
      message: 'One or more fields failed validation.',
      details,
    },
  };
}
