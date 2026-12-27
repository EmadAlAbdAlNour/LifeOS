// Life OS — User Preferences Validation Schemas
// Standards: FR-I18N-001, FR-I18N-003, FR-THEME-002, FR-THEME-003, FR-FIN-003

import { z } from 'zod';
import { supportedCurrencySchema } from '../common/currency';
import { localeSchema, themeModeSchema, weekStartsOnSchema } from '../common/preferences';

export const updateUserPreferencesSchema = z
  .object({
    /** The account's display name. Empty strings are not a name. */
    name: z.string().trim().min(1).max(80).optional(),
    locale: localeSchema.optional(),
    theme: themeModeSchema.optional(),
    defaultCurrency: supportedCurrencySchema.optional(),
    weekStartsOn: weekStartsOnSchema.optional(),
    homeBlocks: z.record(z.string().max(50), z.boolean()).nullable().optional(),
  })
  .strip();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8).max(72),
  })
  .strip();

export const accountWipeSchema = z
  .object({
    confirmation: z.literal('DELETE_ACCOUNT', {
      errorMap: () => ({ message: 'VALIDATION_ACCOUNT_WIPE_CONFIRMATION_REQUIRED' }),
    }),
  })
  .strip();
