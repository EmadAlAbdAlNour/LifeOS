// Life OS — Typed API Client Types
// Standards: NFR-ERR-001, NFR-SEC-002

import type { ApiErrorCode, ApiErrorDetail, ApiResponseMeta } from '@lifeos/contracts';

/**
 * Token provider interface for authentication credential abstraction.
 * Allows web (cookies/memory) and mobile (SecureStore) to inject access/refresh
 * tokens without coupling the shared client to platform storage.
 */
export interface TokenProvider {
  /** Return the current access token, or null if unauthenticated. */
  getAccessToken(): Promise<string | null> | string | null;
  /** Return the persisted refresh token (primarily mobile). */
  getRefreshToken?(): Promise<string | null> | string | null;
  /** Callback invoked when tokens are refreshed. */
  onTokensRefreshed?(tokens: { accessToken: string; refreshToken?: string }): Promise<void> | void;
  /** Callback invoked when authentication fails permanently (e.g. 401 unresolvable). */
  onAuthenticationFailed?(): Promise<void> | void;
}

export interface ClientConfig {
  /** Base URL for API requests (e.g. 'http://localhost:3000' or '' on same-origin web). */
  readonly baseUrl: string;
  /** Optional custom fetch implementation (defaults to global fetch). */
  readonly fetch?: typeof fetch;
  /** Optional token provider for Bearer authorization. */
  readonly tokenProvider?: TokenProvider;
  /** Default headers added to every request. */
  readonly defaultHeaders?: Record<string, string>;
  /**
   * Headers that are worked out when the request is made rather than when the
   * client is built. The device's timezone is one of these: it has to be read in
   * the browser or on the phone, and reading it once at import time would freeze
   * the server's zone into the page.
   */
  readonly dynamicHeaders?: () => Record<string, string> | undefined;
  /** Default fetch credentials mode ('include' for cookies, 'same-origin', or 'omit'). */
  readonly credentials?: RequestCredentials;
  /**
   * Upper bound for a single request, in milliseconds. A request that never
   * settles is indistinguishable from a slow one: the screen spins and nothing
   * is recorded. Defaults to 20000; 0 disables the bound.
   */
  readonly timeoutMs?: number;
}

export interface RequestOptions {
  readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly params?: Record<string, string | number | boolean | undefined | null>;
  readonly signal?: AbortSignal;
  readonly credentials?: RequestCredentials;
  /** Set to true to bypass automatic Bearer token injection. */
  readonly skipAuth?: boolean;
  /** Internal retry attempt counter to prevent infinite token-refresh loops. */
  readonly _retryCount?: number;
}

export interface ClientResponse<T> {
  readonly data: T;
  readonly meta?: ApiResponseMeta;
  readonly status: number;
  readonly headers: Headers;
}

export class LifeOsApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode | string;
  readonly details?: readonly ApiErrorDetail[];
  readonly raw?: unknown;

  constructor(params: {
    message: string;
    status: number;
    code: ApiErrorCode | string;
    details?: readonly ApiErrorDetail[];
    raw?: unknown;
  }) {
    super(params.message);
    this.name = 'LifeOsApiError';
    this.status = params.status;
    this.code = params.code;
    this.details = params.details;
    this.raw = params.raw;
    Object.setPrototypeOf(this, LifeOsApiError.prototype);
  }

  /** Helper to find a specific field validation error detail */
  getFieldDetail(field: string): ApiErrorDetail | undefined {
    return this.details?.find((d) => d.field === field);
  }
}
