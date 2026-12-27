// Life OS — Server-Side Zod Request Validation Helper
// Standards: NFR-ERR-001, NFR-VAL-002, NFR-VAL-003

import { NextResponse } from 'next/server';
import type { ZodType, ZodTypeDef, ZodIssue } from 'zod';
import { API_ERROR_CODES, type ApiErrorDetail, type ApiErrorResponse } from '@lifeos/contracts';
import { errorResponse } from './response';

export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; response: NextResponse<ApiErrorResponse> };

/**
 * Parses and validates an incoming request body with the provided Zod schema.
 * Rejects malformed JSON and translates Zod validation issues into standardized ApiErrorDetails.
 * Always returns parsed, stripped data on success.
 */
export async function validateJson<TOutput, TDef extends ZodTypeDef = ZodTypeDef, TInput = TOutput>(
  request: Request,
  schema: ZodType<TOutput, TDef, TInput>
): Promise<ValidationResult<TOutput>> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return {
      success: false,
      response: errorResponse({
        code: API_ERROR_CODES.VALIDATION_ERROR,
        message: 'Malformed or unparseable JSON payload in request body',
        status: 400,
      }),
    };
  }

  const parseResult = schema.safeParse(body);

  if (!parseResult.success) {
    const details: ApiErrorDetail[] = parseResult.error.issues.map((issue: ZodIssue) => ({
      field: issue.path.length > 0 ? issue.path.join('.') : undefined,
      code: issue.code,
      messageKey: issue.message,
    }));

    return {
      success: false,
      response: errorResponse({
        code: API_ERROR_CODES.VALIDATION_ERROR,
        message: 'Request payload validation failed',
        status: 400,
        details,
      }),
    };
  }

  return {
    success: true,
    data: parseResult.data,
  };
}

/**
 * Validates query params. Invalid filters are a 400, never a silent
 * unfiltered list (Phase 0 correctness fix).
 */
export function validateQuery<TOutput, TDef extends ZodTypeDef = ZodTypeDef, TInput = TOutput>(
  request: Request,
  schema: ZodType<TOutput, TDef, TInput>
): ValidationResult<TOutput> {
  const url = new URL(request.url);
  const queryParams = Object.fromEntries(url.searchParams.entries());
  const parseResult = schema.safeParse(queryParams);
  if (!parseResult.success) {
    const details: ApiErrorDetail[] = parseResult.error.issues.map((issue: ZodIssue) => ({
      field: issue.path.length > 0 ? issue.path.join('.') : undefined,
      code: issue.code,
      messageKey: issue.message,
    }));
    return {
      success: false,
      response: errorResponse({
        code: API_ERROR_CODES.VALIDATION_ERROR,
        message: 'Query parameter validation failed',
        status: 400,
        details,
      }),
    };
  }
  return { success: true, data: parseResult.data };
}
