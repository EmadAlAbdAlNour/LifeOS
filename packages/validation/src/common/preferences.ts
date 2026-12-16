// Life OS — Preferences Validation Schemas

import { z } from 'zod';

export const localeSchema = z.enum(['en', 'ar'], {
  errorMap: () => ({ message: 'VALIDATION_INVALID_LOCALE' }),
});

export const themeModeSchema = z.enum(['LIGHT', 'DARK', 'SYSTEM'], {
  errorMap: () => ({ message: 'VALIDATION_INVALID_THEME' }),
});

export const weekStartsOnSchema = z.union([z.literal(0), z.literal(1), z.literal(6)], {
  errorMap: () => ({ message: 'VALIDATION_INVALID_WEEK_START' }),
});
