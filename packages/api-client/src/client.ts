// Life OS — Typed API Client Implementation
// Standards: NFR-ERR-001, NFR-SEC-002, NFR-VAL-003

import {
  API_ERROR_CODES,
  type ApiErrorCode,
  type ApiErrorDetail,
  type ApiResponse,
  type RegisterInput,
  type LoginInput,
  type AuthResponseDto,
  type AuthTokensDto,
  type UserDto,
  type HealthStatusDto,
  type VersionInfoDto,
} from '@lifeos/contracts';
import {
  LifeOsApiError,
  type ClientConfig,
  type ClientResponse,
  type RequestOptions,
} from './types';

export class LifeOsApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly tokenProvider?: ClientConfig['tokenProvider'];
  private readonly defaultHeaders: Record<string, string>;
  private readonly credentials?: RequestCredentials;

  constructor(config: ClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.fetchImpl = config.fetch ?? (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : (undefined as unknown as typeof fetch));
    this.tokenProvider = config.tokenProvider;
    this.defaultHeaders = config.defaultHeaders ?? {};
    this.credentials = config.credentials;
  }

  /**
   * Core typed fetch wrapper.
   */
  async request<T>(path: string, options: RequestOptions = {}): Promise<ClientResponse<T>> {
    if (!this.fetchImpl) {
      throw new Error('No fetch implementation available in current environment');
    }

    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = this.buildUrl(normalizedPath, options.params);

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...this.defaultHeaders,
      ...options.headers,
    };

    if (options.body !== undefined && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    // Bearer token injection (primarily for mobile or non-cookie environments)
    if (!options.skipAuth && this.tokenProvider) {
      try {
        const token = await this.tokenProvider.getAccessToken();
        if (token && !headers.Authorization && !headers.authorization) {
          headers.Authorization = `Bearer ${token}`;
        }
      } catch {
        // Ignore token provider retrieval errors to allow unauthenticated request or downstream 401 handling
      }
    }

    const fetchOptions: RequestInit = {
      method: options.method ?? 'GET',
      headers,
      signal: options.signal,
      credentials: options.credentials ?? this.credentials,
    };

    if (options.body !== undefined) {
      fetchOptions.body =
        options.body instanceof FormData || typeof options.body === 'string'
          ? (options.body as BodyInit)
          : JSON.stringify(options.body);
    }

    let response: Response;
    try {
      response = await this.fetchImpl(url, fetchOptions);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw err;
      }
      throw new LifeOsApiError({
        message: err instanceof Error ? err.message : 'Network request failed',
        status: 0,
        code: API_ERROR_CODES.INTERNAL_ERROR,
        raw: err,
      });
    }

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    if (!response.ok) {
      let errorBody: unknown = undefined;
      let errorCode: ApiErrorCode | string = API_ERROR_CODES.INTERNAL_ERROR;
      let errorMessage = `HTTP error ${response.status}: ${response.statusText || 'Request failed'}`;
      let errorDetails: readonly ApiErrorDetail[] | undefined = undefined;

      if (isJson) {
        try {
          errorBody = await response.json();
          if (
            errorBody &&
            typeof errorBody === 'object' &&
            'success' in errorBody &&
            (errorBody as ApiResponse<unknown>).success === false
          ) {
            const apiErr = (errorBody as ApiResponse<unknown> & { error: { code: string; message: string; details?: unknown[] } }).error;
            errorCode = (apiErr.code as typeof errorCode) || errorCode;
            errorMessage = apiErr.message || errorMessage;
            errorDetails = apiErr.details as typeof errorDetails;
          }
        } catch {
          // JSON parsing failed, use fallback message
        }
      } else {
        try {
          const text = await response.text();
          if (text) {
            errorMessage = text.slice(0, 300);
          }
        } catch {
          // text reading failed
        }
      }

      if (response.status === 401) {
        errorCode = API_ERROR_CODES.UNAUTHORIZED;
        if (this.tokenProvider?.onAuthenticationFailed) {
          try {
            await this.tokenProvider.onAuthenticationFailed();
          } catch {
            // Suppress callback error
          }
        }
      } else if (response.status === 403) {
        errorCode = API_ERROR_CODES.FORBIDDEN;
      } else if (response.status === 404) {
        errorCode = API_ERROR_CODES.NOT_FOUND;
      } else if (response.status === 409) {
        errorCode = API_ERROR_CODES.CONFLICT;
      } else if (response.status === 429) {
        errorCode = API_ERROR_CODES.RATE_LIMITED;
      }

      throw new LifeOsApiError({
        message: errorMessage,
        status: response.status,
        code: errorCode,
        details: errorDetails,
        raw: errorBody,
      });
    }

    // 204 No Content
    if (response.status === 204) {
      return {
        data: undefined as unknown as T,
        status: response.status,
        headers: response.headers,
      };
    }

    if (!isJson) {
      // If server returned 200 without JSON
      return {
        data: undefined as unknown as T,
        status: response.status,
        headers: response.headers,
      };
    }

    const json = (await response.json()) as ApiResponse<T> | T;

    if (json && typeof json === 'object' && 'success' in json) {
      const envelope = json as ApiResponse<T>;
      if (envelope.success) {
        return {
          data: envelope.data,
          meta: envelope.meta,
          status: response.status,
          headers: response.headers,
        };
      } else {
        throw new LifeOsApiError({
          message: envelope.error.message,
          status: response.status,
          code: envelope.error.code,
          details: envelope.error.details,
          raw: json,
        });
      }
    }

    // Fallback for non-enveloped JSON payloads
    return {
      data: json as T,
      status: response.status,
      headers: response.headers,
    };
  }

  // HTTP Verb convenience methods
  async get<T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
    const res = await this.request<T>(path, { ...options, method: 'GET' });
    return res.data;
  }

  async post<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
    const res = await this.request<T>(path, { ...options, method: 'POST', body });
    return res.data;
  }

  async put<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
    const res = await this.request<T>(path, { ...options, method: 'PUT', body });
    return res.data;
  }

  async patch<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
    const res = await this.request<T>(path, { ...options, method: 'PATCH', body });
    return res.data;
  }

  async delete<T = void>(path: string, options?: Omit<RequestOptions, 'method'>): Promise<T> {
    const res = await this.request<T>(path, { ...options, method: 'DELETE' });
    return res.data;
  }

  /**
   * Health check endpoint
   */
  async health(): Promise<HealthStatusDto> {
    return this.get<HealthStatusDto>('/api/health', { skipAuth: true });
  }

  /**
   * Version check endpoint
   */
  async version(): Promise<VersionInfoDto> {
    return this.get<VersionInfoDto>('/api/version', { skipAuth: true });
  }

  /**
   * Authentication operations namespace
   */
  readonly auth = {
    register: async (input: RegisterInput): Promise<AuthResponseDto> => {
      const res = await this.post<AuthResponseDto>('/api/auth/register', input, { skipAuth: true });
      if (res.tokens && this.tokenProvider?.onTokensRefreshed) {
        await this.tokenProvider.onTokensRefreshed(res.tokens);
      }
      return res;
    },

    login: async (input: LoginInput): Promise<AuthResponseDto> => {
      const res = await this.post<AuthResponseDto>('/api/auth/login', input, { skipAuth: true });
      if (res.tokens && this.tokenProvider?.onTokensRefreshed) {
        await this.tokenProvider.onTokensRefreshed(res.tokens);
      }
      return res;
    },

    logout: async (refreshToken?: string): Promise<void> => {
      await this.post<void>('/api/auth/logout', { refreshToken });
    },

    refresh: async (refreshToken?: string): Promise<AuthTokensDto> => {
      // If refreshToken is not provided, mobile might get it from tokenProvider
      let token = refreshToken;
      if (!token && this.tokenProvider?.getRefreshToken) {
        token = (await this.tokenProvider.getRefreshToken()) ?? undefined;
      }
      const res = await this.post<AuthTokensDto>('/api/auth/refresh', { refreshToken: token }, { skipAuth: true });
      if (this.tokenProvider?.onTokensRefreshed) {
        await this.tokenProvider.onTokensRefreshed(res);
      }
      return res;
    },

    me: async (): Promise<UserDto> => {
      return this.get<UserDto>('/api/auth/me');
    },
  };

  private buildUrl(path: string, params?: RequestOptions['params']): string {
    const full = `${this.baseUrl}${path}`;
    if (!params) return full;

    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        query.set(key, String(value));
      }
    }
    const qs = query.toString();
    return qs ? `${full}?${qs}` : full;
  }
}
