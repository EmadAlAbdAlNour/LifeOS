import { describe, expect, it } from 'vitest';
import {
  SUPPORTED_CURRENCIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type Money,
} from '@lifeos/contracts';
import { createTaskSchema, moneySchema } from '../src';

describe('Cross-Package Integration (@lifeos/contracts <-> @lifeos/validation)', () => {
  it('validates that contracts and validation schemas share type parity and constants', () => {
    expect(SUPPORTED_CURRENCIES).toEqual(['USD', 'EGP', 'SYP']);
    expect(TASK_PRIORITIES).toContain('P1_URGENT');
    expect(TASK_STATUSES).toContain('TODO');

    const validMoneyInput = {
      amount: '999999999999.99',
      currency: 'SYP' as const,
    };

    const parsedMoney: Money = moneySchema.parse(validMoneyInput);
    expect(parsedMoney.amount).toBe('999999999999.99');
    expect(parsedMoney.currency).toBe('SYP');

    const validTaskInput = {
      title: 'Integrated Phase 2 Verification',
      priority: 'P2_HIGH' as const,
      status: 'TODO' as const,
    };

    const parsedTask = createTaskSchema.parse(validTaskInput);
    expect(parsedTask.title).toBe('Integrated Phase 2 Verification');
    expect(parsedTask.priority).toBe('P2_HIGH');
  });
});
