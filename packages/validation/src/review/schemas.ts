// Life OS — Weekly Review & Day Receipt Validation Schemas
// Standards: FR-HOME-006, NFR-VAL-001, NFR-VAL-002

import { z } from 'zod';
import { isoDateSchema } from '../common/primitives';

export const weeklyReviewQuerySchema = z
  .object({
    weekStart: isoDateSchema.optional(),
  })
  .strip();

export const dayReceiptQuerySchema = z
  .object({
    date: isoDateSchema.optional(),
  })
  .strip();

export const closeDayReceiptSchema = z
  .object({
    date: isoDateSchema.optional(),
  })
  .strip();
