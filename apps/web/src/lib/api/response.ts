// Life OS — Unified API Response Envelopes
// Standards: NFR-ERR-001, NFR-VAL-003

import { NextResponse } from 'next/server';
import {
  API_ERROR_CODES,
  type ApiErrorCode,
  type ApiErrorDetail,
  type ApiErrorResponse,
  type ApiResponseMeta,
  type ApiSuccessResponse,
} from '@lifeos/contracts';

/**
 * Creates a standardized 2xx success response adhering to NFR-ERR-001.
 */
export function successResponse<T>(
  data: T,
  status = 200,
  meta?: ApiResponseMeta
): NextResponse<ApiSuccessResponse<T>> {
  const body: ApiSuccessResponse<T> = {
    success: true,
    data,
    meta,
  };
  return NextResponse.json(body, { status });
}

/**
 * Creates a standardized error response adhering to NFR-ERR-001.
 */
export function errorResponse(params: {
  code?: ApiErrorCode | string;
  message: string;
  status?: number;
  details?: readonly ApiErrorDetail[];
}): NextResponse<ApiErrorResponse> {
  const status = params.status ?? 400;
  const code = params.code ?? API_ERROR_CODES.INTERNAL_ERROR;

  const body: ApiErrorResponse = {
    success: false,
    error: {
      code,
      message: params.message,
      details: params.details,
    },
  };

  return NextResponse.json(body, { status });
}
