// Life OS — User Preferences & Settings Domain Types
// Standards: FR-I18N-001, FR-I18N-003, FR-THEME-002, FR-THEME-003, FR-FIN-003

import type { SupportedCurrency } from '../common/currency';
import type { ISODateTimeString, Locale, ThemeMode, UUID } from '../common/types';

export interface UserPreferences {
  readonly userId: UUID;
  readonly locale: Locale;
  readonly theme: ThemeMode;
  readonly defaultCurrency: SupportedCurrency;
  /** 0 = Sunday, 1 = Monday, 6 = Saturday */
  readonly weekStartsOn: 0 | 1 | 6;
  readonly timezone: string; // IANA identifier e.g. "Asia/Damascus", "Africa/Cairo", "UTC"
  readonly updatedAt: ISODateTimeString;
}
