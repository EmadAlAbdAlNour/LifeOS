import { describe, expect, it } from 'vitest';
import { captureInterpretRequestSchema, captureInterpretationSchema } from '../src/capture';

describe('Smart Capture AI contracts', () => {
  it('accepts bounded Arabic and English interpretation requests', () => {
    expect(captureInterpretRequestSchema.safeParse({
      text: 'ادفع ٥٠٠ جنيه بكرا', locale: 'ar', timezone: 'Africa/Cairo', referenceDate: '2026-12-22',
    }).success).toBe(true);
  });

  it('accepts bounded conversational context and rejects oversized context', () => {
    expect(captureInterpretRequestSchema.safeParse({ text: 'خلي الموعد الخميس', locale: 'ar', context: 'Previous capture: اتصل بالمورد' }).success).toBe(true);
    expect(captureInterpretRequestSchema.safeParse({ text: 'change it', locale: 'en', context: 'x'.repeat(1601) }).success).toBe(false);
  });

  it('rejects oversized input and invalid locale', () => {
    expect(captureInterpretRequestSchema.safeParse({ text: 'x'.repeat(1201), locale: 'ar' }).success).toBe(false);
    expect(captureInterpretRequestSchema.safeParse({ text: 'hello', locale: 'fr' }).success).toBe(false);
  });

  it('accepts multiple actions and missing finance values for clarification', () => {
    expect(captureInterpretationSchema.safeParse({
      actions: [
        { kind: 'expense', title: 'مواصلات', description: null, dueDate: null, dueTime: null, priority: 'P3_MEDIUM', amount: null, currency: null, habitType: null, confidence: 0.94 },
        { kind: 'task', title: 'اتصل بالمورد', description: null, dueDate: '2026-12-25', dueTime: '17:00', priority: 'P3_MEDIUM', amount: null, currency: null, habitType: null, confidence: 0.91 },
      ],
      needsClarification: true, clarification: 'ما قيمة المصروف وبأي عملة؟',
      missingFields: ['actions.0.amount', 'actions.0.currency'],
    }).success).toBe(true);
  });

  it('rejects unsupported currencies, malformed dates, and more than eight actions', () => {
    const action = { kind: 'expense', title: 'Taxi', description: null, dueDate: 'tomorrow', dueTime: null, priority: 'P3_MEDIUM', amount: '100', currency: 'EUR', habitType: null, confidence: 0.9 };
    expect(captureInterpretationSchema.safeParse({ actions: [action], needsClarification: false, clarification: null, missingFields: [] }).success).toBe(false);
    expect(captureInterpretationSchema.safeParse({
      actions: Array.from({ length: 9 }, (_, i) => ({ ...action, kind: 'task', title: `Task ${i}`, dueDate: null, amount: null, currency: null })),
      needsClarification: false, clarification: null, missingFields: [],
    }).success).toBe(false);
  });
});
