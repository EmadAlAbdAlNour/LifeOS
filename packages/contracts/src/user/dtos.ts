// Life OS — User Preferences Data Transfer Objects (DTOs)

import type { SupportedCurrency } from '../common/currency';
import type { Locale, ThemeMode } from '../common/types';
import type { UserPreferences } from './types';

export interface UpdateUserPreferencesInput {
  readonly locale?: Locale;
  readonly theme?: ThemeMode;
  readonly defaultCurrency?: SupportedCurrency;
  readonly weekStartsOn?: 0 | 1 | 6;
  readonly timezone?: string;
}

export type UserPreferencesDto = UserPreferences;

export interface AccountWipeInput {
  readonly confirmation: 'DELETE_ACCOUNT';
}

export interface UserDataExportDto {
  readonly exportedAt: string;
  readonly schemaVersion: string;
  readonly user: {
    readonly id: string;
    readonly email: string;
    readonly name: string | null;
    readonly createdAt: string;
    readonly updatedAt: string;
  };
  readonly preferences: UserPreferencesDto | null;
  readonly tasks: readonly unknown[];
  readonly projects: readonly unknown[];
  readonly goals: readonly unknown[];
  readonly habits: readonly unknown[];
  readonly habitRecords: readonly unknown[];
  readonly financeCategories: readonly unknown[];
  readonly transactions: readonly unknown[];
  readonly budgets: readonly unknown[];
  readonly savingsTargets: readonly unknown[];
  readonly notes: readonly unknown[];
}
