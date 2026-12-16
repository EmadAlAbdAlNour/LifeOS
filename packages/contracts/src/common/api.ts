// Life OS — Unified API Envelope and Error Contracts
// Standards: NFR-ERR-001, NFR-VAL-003

export const API_ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  CURRENCY_MISMATCH: 'CURRENCY_MISMATCH',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES];

export interface ApiErrorDetail {
  /** Target field path (e.g. 'amount', 'dueDate', 'checklist.0.title') */
  readonly field?: string;
  /** Granular error identifier */
  readonly code: string;
  /** Translation dictionary key for localized client display */
  readonly messageKey: string;
  /** Optional parameter interpolation for localized messages */
  readonly params?: Record<string, string | number>;
}

export interface ApiError {
  readonly code: ApiErrorCode | string;
  readonly message: string;
  readonly details?: readonly ApiErrorDetail[];
}

export interface ApiResponseMeta {
  readonly page?: number;
  readonly limit?: number;
  readonly total?: number;
  readonly hasMore?: boolean;
  readonly timestamp?: string;
  readonly disclaimers?: {
    readonly en: string;
    readonly ar: string;
  };
}

export interface ApiSuccessResponse<T> {
  readonly success: true;
  readonly data: T;
  readonly meta?: ApiResponseMeta;
}

export interface ApiErrorResponse {
  readonly success: false;
  readonly error: ApiError;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
