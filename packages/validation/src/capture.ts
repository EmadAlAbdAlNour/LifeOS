import { z } from 'zod';

export const captureKindSchema = z.enum(['task', 'expense', 'income', 'note', 'habit', 'goal', 'project']);
export const captureActionSchema = z.object({
  kind: captureKindSchema,
  title: z.string().trim().min(1).max(160),
  categoryName: z.string().trim().min(1).max(100).nullable().optional(),
  description: z.string().max(2000).nullable(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  dueTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(),
  priority: z.enum(['P1_URGENT', 'P2_HIGH', 'P3_MEDIUM', 'P4_LOW']),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/).nullable(),
  currency: z.enum(['USD', 'EGP', 'SYP']).nullable(),
  habitType: z.enum(['POSITIVE', 'UNWANTED']).nullable(),
  confidence: z.number().min(0).max(1),
}).superRefine((action, ctx) => {
  if (action.kind !== 'expense' && action.kind !== 'income' && (action.amount || action.currency)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Only finance actions may include amount or currency.' });
  }
});

export const captureInterpretRequestSchema = z.object({
  text: z.string().trim().min(1).max(1200),
  locale: z.enum(['ar', 'en']),
  timezone: z.string().trim().min(1).max(80).optional(),
  referenceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  context: z.string().max(1600).optional(),
  financeCategories: z.array(z.object({ name: z.string().trim().min(1).max(100), type: z.enum(['INCOME', 'EXPENSE']) })).max(100).optional(),
});

export const captureInterpretationSchema = z.object({
  actions: z.array(captureActionSchema).max(8),
  needsClarification: z.boolean(),
  clarification: z.string().max(500).nullable(),
  missingFields: z.array(z.string().max(80)).max(16),
});

export type CaptureAction = z.infer<typeof captureActionSchema>;
export type CaptureInterpretRequest = z.infer<typeof captureInterpretRequestSchema>;
export type CaptureInterpretation = z.infer<typeof captureInterpretationSchema>;

export const captureLearningLookupSchema = z.object({
  text: z.string().trim().min(1).max(1200),
  locale: z.enum(['ar', 'en']),
});

export const captureLearningContributionSchema = z.object({
  text: z.string().trim().min(1).max(1200),
  locale: z.enum(['ar', 'en']),
  actionKind: captureKindSchema,
});
