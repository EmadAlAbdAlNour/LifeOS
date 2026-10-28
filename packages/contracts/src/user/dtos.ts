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
