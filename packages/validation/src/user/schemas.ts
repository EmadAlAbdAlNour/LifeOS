// Life OS — User Preferences Validation Schemas
// Standards: FR-I18N-001, FR-I18N-003, FR-THEME-002, FR-THEME-003, FR-FIN-003

import { z } from 'zod';
import { supportedCurrencySchema } from '../common/currency';
import { localeSchema, themeModeSchema, weekStartsOnSchema } from '../common/preferences';

export const updateUserPreferencesSchema = z
  .object({
    locale: localeSchema.optional(),
    theme: themeModeSchema.optional(),
    defaultCurrency: supportedCurrencySchema.optional(),
    weekStartsOn: weekStartsOnSchema.optional(),
    timezone: z.string().trim().max(100).optional(),
  })
  .strip();

export const accountWipeSchema = z
  .object({
    confirmation: z.literal('DELETE_ACCOUNT', {
      errorMap: () => ({ message: 'VALIDATION_ACCOUNT_WIPE_CONFIRMATION_REQUIRED' }),
    }),
  })
  .strip();
