import { describe, expect, it } from 'vitest';
import {
  createCategorySchema,
  createSavingsTargetSchema,
  createTransactionSchema,
  setBudgetSchema,
  transactionQueryFilterSchema,
  updateSavingsTargetSchema,
  updateTransactionSchema,
} from '../src/finances';

describe('Personal Finances Validation Schemas (packages/validation)', () => {
  const validUUID = 'c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33';

  describe('createTransactionSchema', () => {
    it('accepts valid transaction in USD', () => {
      const tx = createTransactionSchema.parse({
        date: '2026-10-28',
        amount: '125.50',
        currency: 'USD',
        type: 'EXPENSE',
        categoryId: validUUID,
        description: 'Groceries',
      });
      expect(tx.currency).toBe('USD');
      expect(tx.amount).toBe('125.50');
      expect(tx.type).toBe('EXPENSE');
    });

    it('accepts valid transaction in EGP', () => {
      const tx = createTransactionSchema.parse({
        date: '2026-10-28',
        amount: '850.00',
        currency: 'EGP',
        type: 'INCOME',
        categoryId: validUUID,
      });
      expect(tx.currency).toBe('EGP');
      expect(tx.amount).toBe('850.00');
    });

    it('accepts valid transaction in SYP (New Syrian Pound only)', () => {
      const tx = createTransactionSchema.parse({
        date: '2026-10-28',
        amount: '250.00',
        currency: 'SYP',
        type: 'EXPENSE',
        categoryId: validUUID,
      });
      expect(tx.currency).toBe('SYP');
      expect(tx.amount).toBe('250.00');
    });

    it('rejects transactions with unsupported or missing currencies', () => {
      expect(() =>
        createTransactionSchema.parse({
          date: '2026-10-28',
          amount: '100.00',
          currency: 'EUR' as any,
          type: 'EXPENSE',
          categoryId: validUUID,
        })
      ).toThrow();

      expect(() =>
        createTransactionSchema.parse({
          date: '2026-10-28',
          amount: '100.00',
          type: 'EXPENSE',
          categoryId: validUUID,
        } as any)
      ).toThrow();
    });

    it('rejects transactions with non-positive or invalid decimal amounts', () => {
      expect(() =>
        createTransactionSchema.parse({
          date: '2026-10-28',
          amount: '0.00',
          currency: 'USD',
          type: 'EXPENSE',
          categoryId: validUUID,
        })
      ).toThrow();

      expect(() =>
        createTransactionSchema.parse({
          date: '2026-10-28',
          amount: '-50.00',
          currency: 'USD',
          type: 'EXPENSE',
          categoryId: validUUID,
        })
      ).toThrow();

      expect(() =>
        createTransactionSchema.parse({
          date: '2026-10-28',
          amount: '50.123',
          currency: 'USD',
          type: 'EXPENSE',
          categoryId: validUUID,
        })
      ).toThrow();
    });
  });

  describe('setBudgetSchema', () => {
    it('accepts valid monthly budget per currency', () => {
      const budget = setBudgetSchema.parse({
        categoryId: validUUID,
        currency: 'USD',
        month: '2026-10',
        amount: '500.00',
      });
      expect(budget.currency).toBe('USD');
      expect(budget.month).toBe('2026-10');
      expect(budget.warningThreshold).toBe(80);
      expect(budget.criticalThreshold).toBe(100);
    });

    it('rejects invalid year-month formats', () => {
      expect(() =>
        setBudgetSchema.parse({
          categoryId: validUUID,
          currency: 'USD',
          month: '2026-13', // Invalid month 13
          amount: '500.00',
        })
      ).toThrow();

      expect(() =>
        setBudgetSchema.parse({
          categoryId: validUUID,
          currency: 'USD',
          month: '2026/10',
          amount: '500.00',
        })
      ).toThrow();
    });
  });

  describe('createSavingsTargetSchema', () => {
    it('accepts savings target with explicit currency and target amount', () => {
      const target = createSavingsTargetSchema.parse({
        title: 'Emergency Fund',
        currency: 'USD',
        targetAmount: '5000.00',
        currentAmount: '1200.00',
        targetDate: '2027-12-31',
      });
      expect(target.currency).toBe('USD');
      expect(target.targetAmount).toBe('5000.00');
      expect(target.currentAmount).toBe('1200.00');
    });

    it('defaults currentAmount to 0.00 if omitted', () => {
      const target = createSavingsTargetSchema.parse({
        title: 'New Laptop',
        currency: 'EGP',
        targetAmount: '45000.00',
      });
      expect(target.currentAmount).toBe('0.00');
    });
  });
});
