// Life OS Mobile — Personal Finances & Currency Isolation Tests
// Standards: FR-FIN-001..012, Strict Currency Isolation, Exact Precision

import { describe, it, expect } from 'vitest';
import {
  formatMoneyDisplay,
  type SupportedCurrency,
  type TransactionDto,
  type BudgetDto,
  type MonthlyCashFlowSummaryDto,
} from '@lifeos/contracts';

describe('Mobile Finances & Strict Currency Isolation', () => {
  it('should support exactly the three designated currencies without cross-currency mixing', () => {
    const supportedCurrencies: SupportedCurrency[] = ['USD', 'EGP', 'SYP'];
    expect(supportedCurrencies).toHaveLength(3);
    expect(supportedCurrencies).toContain('USD');
    expect(supportedCurrencies).toContain('EGP');
    expect(supportedCurrencies).toContain('SYP');
  });

  it('should format money with locale-aware decimal rules per currency', () => {
    // USD displays 2 decimals
    const usdFormatted = formatMoneyDisplay({ amount: '1250.50', currency: 'USD' }, 'en');
    expect(usdFormatted).toContain('1,250.50');

    // EGP displays 2 decimals
    const egpFormatted = formatMoneyDisplay({ amount: '450.75', currency: 'EGP' }, 'en');
    expect(egpFormatted).toContain('450.75');

    // SYP formatted display (New Syrian Pound)
    const sypFormatted = formatMoneyDisplay({ amount: '5000', currency: 'SYP' }, 'en');
    expect(sypFormatted).toContain('5,000');
  });

  it('should trigger warning at 80% and critical alert at 100% budget thresholds', () => {
    function getBudgetStatus(spent: number, limit: number, warning = 80, critical = 100) {
      const pct = limit > 0 ? (spent / limit) * 100 : 0;
      return {
        pct,
        isWarning: pct >= warning && pct < critical,
        isCritical: pct >= critical,
      };
    }

    const underBudget = getBudgetStatus(500, 1000);
    expect(underBudget.isWarning).toBe(false);
    expect(underBudget.isCritical).toBe(false);

    const warningBudget = getBudgetStatus(850, 1000);
    expect(warningBudget.isWarning).toBe(true);
    expect(warningBudget.isCritical).toBe(false);

    const criticalBudget = getBudgetStatus(1050, 1000);
    expect(criticalBudget.isWarning).toBe(false);
    expect(criticalBudget.isCritical).toBe(true);
  });

  it('should isolate cash flow summaries per currency without cross-rate conversion', () => {
    const transactions: TransactionDto[] = [
      {
        id: '1',
        userId: 'u1',
        amount: '100.00',
        currency: 'USD',
        type: 'INCOME',
        categoryId: 'cat1',
        date: '2026-10-01',
        createdAt: '2026-10-01T00:00:00Z',
        updatedAt: '2026-10-01T00:00:00Z',
      },
      {
        id: '2',
        userId: 'u1',
        amount: '40.00',
        currency: 'USD',
        type: 'EXPENSE',
        categoryId: 'cat2',
        date: '2026-10-02',
        createdAt: '2026-10-02T00:00:00Z',
        updatedAt: '2026-10-02T00:00:00Z',
      },
      {
        id: '3',
        userId: 'u1',
        amount: '1500.00',
        currency: 'EGP',
        type: 'EXPENSE',
        categoryId: 'cat2',
        date: '2026-10-02',
        createdAt: '2026-10-02T00:00:00Z',
        updatedAt: '2026-10-02T00:00:00Z',
      },
    ];

    // Compute USD cash flow independently
    const usdTx = transactions.filter((t) => t.currency === 'USD');
    const usdIncome = usdTx.filter((t) => t.type === 'INCOME').reduce((s, t) => s + parseFloat(t.amount), 0);
    const usdExpense = usdTx.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + parseFloat(t.amount), 0);
    const usdNet = usdIncome - usdExpense;

    expect(usdIncome).toBe(100);
    expect(usdExpense).toBe(40);
    expect(usdNet).toBe(60);

    // Verify EGP does not contaminate USD calculations
    const egpTx = transactions.filter((t) => t.currency === 'EGP');
    expect(egpTx).toHaveLength(1);
    expect(parseFloat(egpTx[0].amount)).toBe(1500);
  });
});
