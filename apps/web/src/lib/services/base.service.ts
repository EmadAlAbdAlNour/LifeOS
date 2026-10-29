// Life OS — Base Service Utilities and Error Infrastructure
// Standards: NFR-ERR-001, NFR-ERR-002, NFR-SEC-003

import {
  API_ERROR_CODES,
  type ApiErrorCode,
  type ApiErrorDetail,
  type PaginationParams,
} from '@lifeos/contracts';
import { NextResponse } from 'next/server';
import { errorResponse } from '../api/response';

export class ServiceError extends Error {
  readonly code: ApiErrorCode | string;
  readonly status: number;
  readonly details?: readonly ApiErrorDetail[];

  constructor(params: {
    message: string;
    code?: ApiErrorCode | string;
    status?: number;
    details?: readonly ApiErrorDetail[];
  }) {
    super(params.message);
    this.name = 'ServiceError';
    this.code = params.code ?? API_ERROR_CODES.INTERNAL_ERROR;
    this.status = params.status ?? 400;
    this.details = params.details;
  }

  static notFound(message = 'Resource not found'): ServiceError {
    return new ServiceError({
      message,
      code: API_ERROR_CODES.NOT_FOUND,
      status: 404,
    });
  }

  static forbidden(message = 'Access denied'): ServiceError {
    return new ServiceError({
      message,
      code: API_ERROR_CODES.FORBIDDEN,
      status: 403,
    });
  }

  static badRequest(message: string, details?: readonly ApiErrorDetail[]): ServiceError {
    return new ServiceError({
      message,
      code: API_ERROR_CODES.VALIDATION_ERROR,
      status: 400,
      details,
    });
  }

  static conflict(message = 'Resource conflict'): ServiceError {
    return new ServiceError({
      message,
      code: API_ERROR_CODES.CONFLICT,
      status: 409,
    });
  }
}

export interface ParsedPagination {
  page: number;
  limit: number;
  skip: number;
  take: number;
}

/**
 * Standard pagination parameter parser with bounded limits.
 */
export function parsePagination(
  params?: PaginationParams,
  defaultLimit = 20,
  maxLimit = 100
): ParsedPagination {
  const page = Math.max(1, Number(params?.page) || 1);
  const rawLimit = Number(params?.limit) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, rawLimit));
  const skip = (page - 1) * limit;

  return {
    page,
    limit,
    skip,
    take: limit,
  };
}

/**
 * Translates service errors or unexpected exceptions into standardized ApiErrorResponse envelopes.
 */
export function handleServiceError(error: unknown): NextResponse {
  if (error instanceof ServiceError) {
    return errorResponse({
      code: error.code,
      message: error.message,
      status: error.status,
      details: error.details,
    });
  }

  return errorResponse({
    code: API_ERROR_CODES.INTERNAL_ERROR,
    message: 'An unexpected internal error occurred',
    status: 500,
  });
}
