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
  type UpdateUserPreferencesInput,
  type HealthStatusDto,
  type VersionInfoDto,
  type FinanceCategoryDto,
  type CreateCategoryInput,
  type UpdateCategoryInput,
  type TransactionDto,
  type CreateTransactionInput,
  type UpdateTransactionInput,
  type TransactionQueryFilter,
  type BudgetDto,
  type SetBudgetInput,
  type SavingsTargetDto,
  type CreateSavingsTargetInput,
  type UpdateSavingsTargetInput,
  type MonthlyCashFlowSummaryDto,
  type SupportedCurrency,
  type TaskDto,
  type CreateTaskInput,
  type UpdateTaskInput,
  type TaskQueryFilter,
  type ProjectDto,
  type CreateProjectInput,
  type UpdateProjectInput,
  type ProjectQueryFilter,
  type ProjectMilestone,
  type CreateMilestoneInput,
  type UpdateMilestoneInput,
  type UpdateChecklistItemInput,
  type HabitWithScheduleDto,
  type CreateHabitDefinitionInput,
  type UpdateHabitDefinitionInput,
  type HabitQueryFilter,
  type HabitRecordDto,
  type CreateHabitRecordInput,
  type HabitRecordQueryFilter,
  type GoalDto,
  type CreateGoalInput,
  type UpdateGoalInput,
  type GoalQueryFilter,
  type GoalMilestone,
  type CreateGoalMilestoneInput,
  type NoteDto,
  type CreateNoteInput,
  type UpdateNoteInput,
  type NoteQueryFilter,
  type DailyPlanningSnapshotDto,
  type DayReceiptDto,
  type HomeDashboardDto,
  type WeeklyReviewDto,
  type UserDataExportDto,
  type AccountWipeInput,
  type CalendarDto,
  type CreateLifeAreaInput,
  type DismissOrganizeInput,
  type EntityOptionsDto,
  type InboxDto,
  type LifeArea,
  type LifeAreaOverviewDto,
  type OrganizeSuggestionsDto,
  type ProcessInboxInput,
  type RecentRecordsDto,
  type RelatedItemsDto,
  type SearchV2ResponseDto,
  type UpdateGoalMilestoneInput,
  type UpdateLifeAreaInput,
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
  private readonly dynamicHeaders?: () => Record<string, string> | undefined;
  private readonly credentials?: RequestCredentials;
  private readonly timeoutMs: number;
  private refreshPromise: Promise<string | null> | null = null;

  constructor(config: ClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.fetchImpl = config.fetch ?? (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : (undefined as unknown as typeof fetch));
    this.tokenProvider = config.tokenProvider;
    this.defaultHeaders = config.defaultHeaders ?? {};
    this.dynamicHeaders = config.dynamicHeaders;
    this.credentials = config.credentials;
    this.timeoutMs = config.timeoutMs === undefined ? 60000 : config.timeoutMs;
  }

  /**
   * Internal single-flight refresh executor.
   * Prevents parallel refresh storms and preserves credentials during temporary network errors.
   */
  private async performTokenRefresh(): Promise<string | null> {
    // If a token provider is configured for Bearer auth:
    if (this.tokenProvider) {
      if (typeof this.tokenProvider.getRefreshToken !== 'function') {
        // Bearer client without refresh token capability cannot refresh
        return null;
      }

      let refreshToken: string | null = null;
      try {
        refreshToken = (await this.tokenProvider.getRefreshToken()) ?? null;
      } catch {
        refreshToken = null;
      }

      if (!refreshToken) {
        return null;
      }

      try {
        const res = await this.post<AuthTokensDto>(
          '/api/auth/refresh',
          { refreshToken },
          {
            skipAuth: true,
            _retryCount: 1,
          }
        );

        if (res && res.accessToken) {
          if (this.tokenProvider.onTokensRefreshed) {
            try {
              await this.tokenProvider.onTokensRefreshed(res);
            } catch {
              // Suppress callback error
            }
          }
          return res.accessToken;
        }

        return null;
      } catch (err: unknown) {
        // Only definitive 401 Unauthorized (expired, invalid, revoked refresh token) triggers credential wipe.
        // Generic 403 (e.g. CSRF/WAF), 429 rate limits, 5xx server errors, or network drops must preserve stored credentials.
        if (err instanceof LifeOsApiError && err.status === 401) {
          if (this.tokenProvider.onAuthenticationFailed) {
            try {
              await this.tokenProvider.onAuthenticationFailed();
            } catch {
              // Suppress callback error
            }
          }
        }
        throw err;
      }
    }

    // Cookie-based client (web browser):
    if (this.credentials === 'include') {
      try {
        const res = await this.post<AuthTokensDto>(
          '/api/auth/refresh',
          {},
          {
            skipAuth: true,
            _retryCount: 1,
            credentials: 'include',
          }
        );
        return res ? 'cookie-refreshed' : null;
      } catch (err) {
        throw err;
      }
    }

    return null;
  }

  /**
   * Single-flight coordinator for concurrent 401 refresh requests.
   */
  private async getOrStartTokenRefresh(): Promise<string | null> {
    if (!this.refreshPromise) {
      this.refreshPromise = this.performTokenRefresh().finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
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

    let dynamic: Record<string, string> | undefined;
    if (this.dynamicHeaders) {
      try {
        dynamic = this.dynamicHeaders();
      } catch {
        // A header that cannot be worked out must not fail the request.
        dynamic = undefined;
      }
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...this.defaultHeaders,
      ...(dynamic ?? {}),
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

    // Every request is bounded. Without this a connection that stalls leaves the
    // caller waiting forever with nothing on screen and nothing recorded, which
    // is what a login spinner that never resolves actually is.
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let signal = options.signal;
    if (!signal && this.timeoutMs > 0 && typeof AbortController !== 'undefined') {
      const controller = new AbortController();
      signal = controller.signal;
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
    }

    const fetchOptions: RequestInit = {
      method: options.method ?? 'GET',
      headers,
      signal,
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
      if (!response) {
        throw new Error('Network request failed: empty response received');
      }
    } catch (err: unknown) {
      // Three failures, three plain sentences: the screen is read by a person,
      // not by us. Our own bound, a platform abort, and a transport failure that
      // never got a response each say what happened in one line.
      if (timedOut) {
        throw new LifeOsApiError({
          message:
            'انتهت مهلة الاتصال بالسيرفر بعد ' +
            Math.round(this.timeoutMs / 1000) +
            ' ثانية. تحقّق من الشبكة وحاول مرة أخرى.',
          status: 0,
          code: API_ERROR_CODES.INTERNAL_ERROR,
          raw: err,
        });
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new LifeOsApiError({
          message: 'أُلغي الطلب قبل أن يرد السيرفر. حاول مرة أخرى.',
          status: 0,
          code: API_ERROR_CODES.INTERNAL_ERROR,
          raw: err,
        });
      }
      throw new LifeOsApiError({
        message: 'تعذّر الاتصال بالسيرفر: ' + (err instanceof Error ? err.message : 'network request failed'),
        status: 0,
        code: API_ERROR_CODES.INTERNAL_ERROR,
        raw: err,
      });
    } finally {
      if (timer !== undefined) clearTimeout(timer);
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

        const isAuthRoute =
          normalizedPath.startsWith('/api/auth/login') ||
          normalizedPath.startsWith('/api/auth/register') ||
          normalizedPath.startsWith('/api/auth/refresh') ||
          normalizedPath.startsWith('/api/auth/logout');

        const canAttemptRefresh =
          !options.skipAuth &&
          (!options._retryCount || options._retryCount < 1) &&
          !isAuthRoute;

        if (canAttemptRefresh) {
          try {
            const refreshedToken = await this.getOrStartTokenRefresh();
            if (refreshedToken) {
              const retryHeaders: Record<string, string> = { ...options.headers };
              if (refreshedToken !== 'cookie-refreshed') {
                retryHeaders.Authorization = `Bearer ${refreshedToken}`;
              }
              return await this.request<T>(path, {
                ...options,
                headers: retryHeaders,
                _retryCount: (options._retryCount ?? 0) + 1,
              });
            }
          } catch (refreshErr) {
            // Propagate refresh error directly
            if (refreshErr instanceof LifeOsApiError) {
              throw refreshErr;
            }
            throw refreshErr;
          }
        }

        // Definitive failure or unrefreshable route: notify token provider if not an expected failure on login/register
        if (this.tokenProvider?.onAuthenticationFailed && !isAuthRoute) {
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
      // Non-JSON payload (e.g. text/csv, text/markdown)
      const text = await response.text();
      return {
        data: text as unknown as T,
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
      const res = await this.post<AuthTokensDto>(
        '/api/auth/refresh',
        { refreshToken: token },
        { skipAuth: true, _retryCount: 1 }
      );
      if (this.tokenProvider?.onTokensRefreshed) {
        await this.tokenProvider.onTokensRefreshed(res);
      }
      return res;
    },

    me: async (): Promise<UserDto> => {
      return this.get<UserDto>('/api/auth/me');
    },

    updatePreferences: async (input: UpdateUserPreferencesInput): Promise<UserDto> => {
      return this.patch<UserDto>('/api/auth/me', input);
    },

    /** The account's own name, on the same route as the preferences. */
    updateProfile: async (input: { name: string }): Promise<UserDto> => {
      return this.patch<UserDto>('/api/auth/me', input);
    },

    /** Changing the password requires the current one and signs out other sessions. */
    changePassword: async (input: {
      currentPassword: string;
      newPassword: string;
    }): Promise<{ changed: boolean }> => {
      return this.post<{ changed: boolean }>('/api/auth/password', input);
    },
  };

  /** One query across tasks, notes and projects - the shell's search. */
  readonly search = {
    query: async (term: string, perType?: number): Promise<SearchV2ResponseDto> => {
      return this.get<SearchV2ResponseDto>('/api/search', { params: { q: term, perType } });
    },
    recent: async (limit?: number): Promise<RecentRecordsDto> => {
      return this.get<RecentRecordsDto>('/api/search/recent', { params: { limit } });
    },
  };

  /** Connected system: areas, related items, inbox, organize, calendar, picker options. */
  readonly connected = {
    areas: {
      list: async (includeArchived?: boolean): Promise<LifeArea[]> =>
        this.get<LifeArea[]>('/api/life-areas', { params: includeArchived ? { includeArchived: true } : undefined }),
      get: async (id: string): Promise<LifeArea> =>
        this.get<LifeArea>(`/api/life-areas/${id}`),
      create: async (input: CreateLifeAreaInput): Promise<LifeArea> =>
        this.post<LifeArea>('/api/life-areas', input),
      update: async (id: string, input: UpdateLifeAreaInput): Promise<LifeArea> =>
        this.patch<LifeArea>(`/api/life-areas/${id}`, input),
      delete: async (id: string, hard = false): Promise<{ archived: boolean }> =>
        this.delete<{ archived: boolean }>(`/api/life-areas/${id}`, { params: hard ? { hard: true } : undefined }),
      overview: async (id: string, timezone?: string): Promise<LifeAreaOverviewDto> =>
        this.get<LifeAreaOverviewDto>(`/api/life-areas/${id}/overview`, { params: timezone ? { timezone } : undefined }),
    },
    related: async (type: 'task' | 'project' | 'goal' | 'habit' | 'note', id: string, limit?: number): Promise<RelatedItemsDto> => {
      const plural = { task: 'tasks', project: 'projects', goal: 'goals', habit: 'habits', note: 'notes' }[type];
      return this.get<RelatedItemsDto>(`/api/${plural}/${id}/related`, { params: { limit } });
    },
    inbox: {
      list: async (): Promise<InboxDto> => this.get<InboxDto>('/api/inbox'),
      process: async (input: ProcessInboxInput): Promise<{ ok: true; convertedId?: string }> =>
        this.post<{ ok: true; convertedId?: string }>('/api/inbox/process', input),
    },
    organize: {
      suggestions: async (): Promise<OrganizeSuggestionsDto> =>
        this.get<OrganizeSuggestionsDto>('/api/organize/suggestions'),
      dismiss: async (input: DismissOrganizeInput): Promise<{ ok: true }> =>
        this.post<{ ok: true }>('/api/organize/dismissals', input),
      undismiss: async (input: DismissOrganizeInput): Promise<{ ok: true }> =>
        this.request<{ ok: true }>('/api/organize/dismissals', { method: 'DELETE', body: input }).then((r) => r.data),
    },
    calendar: async (from: string, to: string): Promise<CalendarDto> =>
      this.get<CalendarDto>('/api/calendar', { params: { from, to } }),
    entityOptions: async (
      type: string, q?: string, page?: number, limit?: number
    ): Promise<EntityOptionsDto> =>
      this.get<EntityOptionsDto>('/api/entities/options', { params: { type, q, page, limit } }),
  };

  /**
   * Personal Finances operations namespace (FR-FIN-001..012)
   */
  readonly finances = {
    categories: {
      list: async (): Promise<FinanceCategoryDto[]> => {
        return this.get<FinanceCategoryDto[]>('/api/finances/categories');
      },
      get: async (id: string): Promise<FinanceCategoryDto> => {
        return this.get<FinanceCategoryDto>(`/api/finances/categories/${id}`);
      },
      create: async (input: CreateCategoryInput): Promise<FinanceCategoryDto> => {
        return this.post<FinanceCategoryDto>('/api/finances/categories', input);
      },
      update: async (id: string, input: UpdateCategoryInput): Promise<FinanceCategoryDto> => {
        return this.patch<FinanceCategoryDto>(`/api/finances/categories/${id}`, input);
      },
      delete: async (id: string): Promise<{ deleted: true }> => {
        return this.delete<{ deleted: true }>(`/api/finances/categories/${id}`);
      },
    },

    transactions: {
      list: async (filter?: TransactionQueryFilter): Promise<TransactionDto[]> => {
        return this.get<TransactionDto[]>('/api/finances/transactions', { params: filter as Record<string, string | number | boolean | undefined> });
      },
      get: async (id: string): Promise<TransactionDto> => {
        return this.get<TransactionDto>(`/api/finances/transactions/${id}`);
      },
      create: async (input: CreateTransactionInput): Promise<TransactionDto> => {
        return this.post<TransactionDto>('/api/finances/transactions', input);
      },
      update: async (id: string, input: UpdateTransactionInput): Promise<TransactionDto> => {
        return this.patch<TransactionDto>(`/api/finances/transactions/${id}`, input);
      },
      delete: async (id: string): Promise<{ deleted: true }> => {
        return this.delete<{ deleted: true }>(`/api/finances/transactions/${id}`);
      },
      exportCsv: async (filter?: TransactionQueryFilter): Promise<string> => {
        const res = await this.request<string>('/api/finances/transactions/export', {
          method: 'GET',
          params: filter as Record<string, string | number | boolean | undefined>,
        });
        return typeof res.data === 'string' ? res.data : '';
      },
      importCsv: async (csv: string, currency?: SupportedCurrency): Promise<{ importedCount: number }> => {
        return this.post<{ importedCount: number }>('/api/finances/transactions/import', { csv, currency });
      },
    },

    budgets: {
      list: async (month: string, currency?: SupportedCurrency): Promise<BudgetDto[]> => {
        return this.get<BudgetDto[]>('/api/finances/budgets', {
          params: { month, ...(currency ? { currency } : {}) },
        });
      },
      set: async (input: SetBudgetInput): Promise<BudgetDto> => {
        return this.post<BudgetDto>('/api/finances/budgets', input);
      },
      delete: async (id: string): Promise<{ deleted: true }> => {
        return this.delete<{ deleted: true }>(`/api/finances/budgets/${id}`);
      },
    },

    savingsTargets: {
      list: async (currency?: SupportedCurrency, goalId?: string): Promise<SavingsTargetDto[]> => {
        return this.get<SavingsTargetDto[]>('/api/finances/savings-targets', {
          params: { currency, goalId },
        });
      },
      get: async (id: string): Promise<SavingsTargetDto> => {
        return this.get<SavingsTargetDto>(`/api/finances/savings-targets/${id}`);
      },
      create: async (input: CreateSavingsTargetInput): Promise<SavingsTargetDto> => {
        return this.post<SavingsTargetDto>('/api/finances/savings-targets', input);
      },
      update: async (id: string, input: UpdateSavingsTargetInput): Promise<SavingsTargetDto> => {
        return this.patch<SavingsTargetDto>(`/api/finances/savings-targets/${id}`, input);
      },
      delete: async (id: string): Promise<{ deleted: true }> => {
        return this.delete<{ deleted: true }>(`/api/finances/savings-targets/${id}`);
      },
    },

    cashFlow: {
      getMonthlySummary: async (month: string, currency: SupportedCurrency): Promise<MonthlyCashFlowSummaryDto> => {
        return this.get<MonthlyCashFlowSummaryDto>('/api/finances/cash-flow', {
          params: { month, currency },
        });
      },
    },
  };

  /**
   * Task Management operations namespace (FR-TASK-001..008)
   */
  readonly tasks = {
    list: async (filter?: TaskQueryFilter): Promise<TaskDto[]> => {
      return this.get<TaskDto[]>('/api/tasks', { params: filter as Record<string, string | number | boolean | undefined> });
    },
    get: async (id: string): Promise<TaskDto> => {
      return this.get<TaskDto>(`/api/tasks/${id}`);
    },
    create: async (input: CreateTaskInput): Promise<TaskDto> => {
      return this.post<TaskDto>('/api/tasks', input);
    },
    update: async (id: string, input: UpdateTaskInput): Promise<TaskDto> => {
      return this.patch<TaskDto>(`/api/tasks/${id}`, input);
    },
    delete: async (id: string): Promise<{ deleted: true }> => {
      return this.delete<{ deleted: true }>(`/api/tasks/${id}`);
    },
    complete: async (id: string): Promise<{ completedTask: TaskDto; nextTask: TaskDto | null }> => {
      return this.post<{ completedTask: TaskDto; nextTask: TaskDto | null }>(`/api/tasks/${id}/complete`);
    },
    updateChecklistItem: async (
      taskId: string,
      itemId: string,
      input: UpdateChecklistItemInput
    ): Promise<TaskDto> => {
      return this.patch<TaskDto>(`/api/tasks/${taskId}/checklist/${itemId}`, input);
    },
  };

  /**
   * Projects operations namespace (FR-PROJ-001..007)
   */
  readonly projects = {
    list: async (filter?: ProjectQueryFilter): Promise<ProjectDto[]> => {
      return this.get<ProjectDto[]>('/api/projects', { params: filter as Record<string, string | number | boolean | undefined> });
    },
    get: async (id: string): Promise<ProjectDto> => {
      return this.get<ProjectDto>(`/api/projects/${id}`);
    },
    create: async (input: CreateProjectInput): Promise<ProjectDto> => {
      return this.post<ProjectDto>('/api/projects', input);
    },
    update: async (id: string, input: UpdateProjectInput): Promise<ProjectDto> => {
      return this.patch<ProjectDto>(`/api/projects/${id}`, input);
    },
    delete: async (id: string): Promise<{ deleted: true }> => {
      return this.delete<{ deleted: true }>(`/api/projects/${id}`);
    },
    addMilestone: async (projectId: string, input: CreateMilestoneInput): Promise<ProjectMilestone> => {
      return this.post<ProjectMilestone>(`/api/projects/${projectId}/milestones`, input);
    },
    updateMilestone: async (
      projectId: string,
      milestoneId: string,
      input: UpdateMilestoneInput
    ): Promise<ProjectMilestone> => {
      return this.patch<ProjectMilestone>(
        `/api/projects/${projectId}/milestones/${milestoneId}`,
        input
      );
    },
    deleteMilestone: async (projectId: string, milestoneId: string): Promise<{ deleted: true }> => {
      return this.delete<{ deleted: true }>(
        `/api/projects/${projectId}/milestones/${milestoneId}`
      );
    },
  };

  /**
   * Habit Management operations namespace (FR-HABIT-001..015)
   */
  readonly habits = {
    list: async (filter?: HabitQueryFilter): Promise<HabitWithScheduleDto[]> => {
      return this.get<HabitWithScheduleDto[]>('/api/habits', { params: filter as Record<string, string | number | boolean | undefined> });
    },
    get: async (id: string): Promise<HabitWithScheduleDto> => {
      return this.get<HabitWithScheduleDto>(`/api/habits/${id}`);
    },
    create: async (input: CreateHabitDefinitionInput): Promise<HabitWithScheduleDto> => {
      return this.post<HabitWithScheduleDto>('/api/habits', input);
    },
    update: async (id: string, input: UpdateHabitDefinitionInput): Promise<HabitWithScheduleDto> => {
      return this.patch<HabitWithScheduleDto>(`/api/habits/${id}`, input);
    },
    delete: async (id: string): Promise<{ deleted: true }> => {
      return this.delete<{ deleted: true }>(`/api/habits/${id}`);
    },
    records: {
      list: async (filter?: HabitRecordQueryFilter): Promise<HabitRecordDto[]> => {
        return this.get<HabitRecordDto[]>('/api/habits/records', { params: filter as Record<string, string | number | boolean | undefined> });
      },
      create: async (input: CreateHabitRecordInput): Promise<HabitRecordDto> => {
        return this.post<HabitRecordDto>('/api/habits/records', input);
      },
    },
  };

  /**
   * Goals operations namespace (FR-GOAL-001..007)
   */
  readonly goals = {
    list: async (filter?: GoalQueryFilter): Promise<GoalDto[]> => {
      return this.get<GoalDto[]>('/api/goals', { params: filter as Record<string, string | number | boolean | undefined> });
    },
    get: async (id: string): Promise<GoalDto> => {
      return this.get<GoalDto>(`/api/goals/${id}`);
    },
    create: async (input: CreateGoalInput): Promise<GoalDto> => {
      return this.post<GoalDto>('/api/goals', input);
    },
    update: async (id: string, input: UpdateGoalInput): Promise<GoalDto> => {
      return this.patch<GoalDto>(`/api/goals/${id}`, input);
    },
    delete: async (id: string): Promise<{ deleted: true }> => {
      return this.delete<{ deleted: true }>(`/api/goals/${id}`);
    },
    addMilestone: async (goalId: string, input: CreateGoalMilestoneInput): Promise<GoalMilestone> => {
      return this.post<GoalMilestone>(`/api/goals/${goalId}/milestones`, input);
    },
    updateMilestone: async (goalId: string, milestoneId: string, input: UpdateGoalMilestoneInput): Promise<GoalMilestone> => {
      return this.patch<GoalMilestone>(`/api/goals/${goalId}/milestones/${milestoneId}`, input);
    },
    deleteMilestone: async (goalId: string, milestoneId: string): Promise<{ deleted: true }> => {
      return this.delete<{ deleted: true }>(`/api/goals/${goalId}/milestones/${milestoneId}`);
    },
  };

  /**
   * Notes operations namespace (FR-NOTE-001..006)
   */
  readonly notes = {
    list: async (filter?: NoteQueryFilter): Promise<NoteDto[]> => {
      return this.get<NoteDto[]>('/api/notes', { params: filter as Record<string, string | number | boolean | undefined> });
    },
    get: async (id: string): Promise<NoteDto> => {
      return this.get<NoteDto>(`/api/notes/${id}`);
    },
    create: async (input: CreateNoteInput): Promise<NoteDto> => {
      return this.post<NoteDto>('/api/notes', input);
    },
    update: async (id: string, input: UpdateNoteInput): Promise<NoteDto> => {
      return this.patch<NoteDto>(`/api/notes/${id}`, input);
    },
    delete: async (id: string): Promise<{ deleted: true }> => {
      return this.delete<{ deleted: true }>(`/api/notes/${id}`);
    },
    exportMarkdown: async (id: string): Promise<string> => {
      const res = await this.request<string>(`/api/notes/${id}/export`, { method: 'GET' });
      return typeof res.data === 'string' ? res.data : '';
    },
    exportBatch: async (filter?: NoteQueryFilter): Promise<{ notes: Array<{ id: string; title: string; filename: string; markdown: string }> }> => {
      return this.get<{ notes: Array<{ id: string; title: string; filename: string; markdown: string }> }>('/api/notes/export', {
        params: filter as Record<string, string | number | boolean | undefined>,
      });
    },
  };

  /**
   * Home & Daily Planning operations namespace (FR-HOME-001..005)
   */
  readonly home = {
    getSnapshot: async (date?: string): Promise<DailyPlanningSnapshotDto> => {
      return this.get<DailyPlanningSnapshotDto>('/api/home/snapshot', {
        params: date ? { date } : undefined,
      });
    },
    /** The day's receipt: one line per item, the countdown target and the closing tally. */
    /** Everything the home screen prints, computed server-side from the model. */
    getDashboard: async (): Promise<HomeDashboardDto> => {
      return this.get<HomeDashboardDto>('/api/home/dashboard');
    },
    getReceipt: async (date?: string): Promise<DayReceiptDto> => {
      return this.get<DayReceiptDto>('/api/home/receipt', {
        params: date ? { date } : undefined,
      });
    },
    /** Stamps the day as finished ("أنهيت اليوم"). Idempotent. */
    closeDay: async (date?: string): Promise<DayReceiptDto> => {
      return this.post<DayReceiptDto>('/api/home/receipt/close', date ? { date } : {});
    },
    /** Lifts the stamp so the receipt is open again. */
    reopenDay: async (date?: string): Promise<DayReceiptDto> => {
      return this.delete<DayReceiptDto>('/api/home/receipt/close', {
        params: date ? { date } : undefined,
      });
    },
  };

  /**
   * Weekly Review namespace (FR-HOME-006)
   */
  readonly review = {
    getWeekly: async (weekStart?: string): Promise<WeeklyReviewDto> => {
      return this.get<WeeklyReviewDto>('/api/review/weekly', {
        params: weekStart ? { weekStart } : undefined,
      });
    },
  };

  /**
   * Account Data Export & Erasure operations namespace (FR-DATA-001..003)
   */
  readonly data = {
    export: async (): Promise<UserDataExportDto> => {
      return this.get<UserDataExportDto>('/api/data/export');
    },
    wipe: async (input: AccountWipeInput): Promise<{ erased: true; timestamp: string }> => {
      return this.post<{ erased: true; timestamp: string }>('/api/data/wipe', input);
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
