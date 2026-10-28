// Life OS — Authentication & System Data Transfer Objects (DTOs)
// Standards: NFR-SEC-001, NFR-SEC-002, NFR-SEC-003, NFR-ERR-001

import type { SupportedCurrency } from '../common/currency';
import type { Locale } from '../common/types';
import type { AuthTokens, HealthStatus, User, VersionInfo } from './types';

export interface RegisterInput {
  readonly email: string;
  readonly password: string;
  readonly name?: string;
  readonly locale?: Locale;
  readonly defaultCurrency?: SupportedCurrency;
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export type UserDto = User;
export type AuthTokensDto = AuthTokens;

export interface AuthResponseDto {
  readonly user: UserDto;
  readonly tokens: AuthTokensDto;
}

export type HealthStatusDto = HealthStatus;
export type VersionInfoDto = VersionInfo;
