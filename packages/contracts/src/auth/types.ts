// Life OS — Authentication & System Domain Types
// Standards: NFR-SEC-001, NFR-SEC-002, NFR-SEC-003, NFR-ERR-001

import type { ISODateTimeString, UUID } from '../common/types';
import type { UserPreferences } from '../user/types';

export interface User {
  readonly id: UUID;
  readonly email: string;
  readonly name: string | null;
  readonly preferences?: UserPreferences;
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
}

export interface AuthTokens {
  readonly accessToken: string;
  readonly refreshToken?: string;
  readonly expiresIn: number; // Duration in seconds (e.g. 900 for 15 minutes)
}

export interface AuthSession {
  readonly user: User;
  readonly tokens: AuthTokens;
}

export interface HealthStatus {
  readonly status: 'ok' | 'degraded' | 'unavailable';
  readonly timestamp: ISODateTimeString;
  readonly database: 'connected' | 'disconnected';
  readonly uptime: number;
}

export interface VersionInfo {
  readonly version: string;
  readonly environment: string;
  readonly buildTime?: string;
}
