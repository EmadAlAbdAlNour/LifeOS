import { describe, expect, it } from 'vitest';
import {
  addMoney,
  compareMoney,
  createMoney,
  CurrencyMismatchError,
  formatCentsToDecimal,
  formatMoneyDisplay,
  isNegativeMoney,
  isPositiveMoney,
  isZeroMoney,
  MonetaryPrecisionError,
  parseToCents,
  subtractMoney,
  type Money,
} from '../src/common/money';
import {
  CURRENCY_METADATA,
  SUPPORTED_CURRENCIES,
  formatCurrencyLabel,
  type SupportedCurrency,
} from '../src/common/currency';

describe('Exact Monetary Precision & Currency Isolation (packages/contracts)', () => {
  describe('Currency Labels', () => {
    it('labels the New Syrian Pound explicitly and never with the old pound symbol', () => {
      expect(formatCurrencyLabel('SYP', 'en')).toBe('SYP (New Syrian Pound)');
      expect(formatCurrencyLabel('SYP', 'ar')).toBe('SYP (ليرة سورية جديدة)');
      for (const locale of ['en', 'ar'] as const) {
        for (const code of SUPPORTED_CURRENCIES) {
          const label = formatCurrencyLabel(code, locale);
          expect(label).not.toContain('(LS)');
          expect(label).not.toContain('ل.س');
        }
      }
      expect(formatCurrencyLabel('USD', 'en')).toBe('USD ($)');
      expect(formatCurrencyLabel('EGP', 'en')).toBe('EGP (E£)');
    });
  });

  describe('Supported Currencies Whitelist', () => {
    it('strictly supports only USD, EGP, and SYP (New Syrian Pound only)', () => {
      expect(SUPPORTED_CURRENCIES).toEqual(['USD', 'EGP', 'SYP']);
      expect(CURRENCY_METADATA.USD.storageDecimals).toBe(2);
      expect(CURRENCY_METADATA.EGP.storageDecimals).toBe(2);
      expect(CURRENCY_METADATA.SYP.storageDecimals).toBe(2);
      expect(CURRENCY_METADATA.SYP.dynamicCashDecimals).toBe(true);
    });

    it('rejects unsupported currencies in createMoney', () => {
      expect(() => createMoney('100.00', 'EUR' as SupportedCurrency)).toThrow(
        CurrencyMismatchError
      );
      expect(() => createMoney('100.00', 'OLD_SYP' as SupportedCurrency)).toThrow(
        CurrencyMismatchError
      );
    });
  });

  describe('Cents Parsing & Scale/Precision Boundaries', () => {
    it('parses valid decimal strings to exact BigInt cents', () => {
      expect(parseToCents('0.00')).toBe(0n);
      expect(parseToCents('1250.50')).toBe(125050n);
      expect(parseToCents('0.10')).toBe(10n);
      expect(parseToCents('0.20')).toBe(20n);
      expect(parseToCents('100')).toBe(10000n);
      expect(parseToCents('100.5')).toBe(10050n);
      expect(parseToCents('-45.25')).toBe(-4525n);
    });

    it('formats BigInt cents back to exact decimal string', () => {
      expect(formatCentsToDecimal(0n)).toBe('0.00');
      expect(formatCentsToDecimal(125050n)).toBe('1250.50');
      expect(formatCentsToDecimal(-4525n)).toBe('-45.25');
      expect(formatCentsToDecimal(7n)).toBe('0.07');
    });

    it('rejects decimal scale exceeding 2 decimal places (NUMERIC(14, 2) limit)', () => {
      expect(() => parseToCents('10.001')).toThrow(MonetaryPrecisionError);
      expect(() => parseToCents('0.12345')).toThrow(MonetaryPrecisionError);
    });

    it('rejects invalid decimal strings or malformed inputs', () => {
      expect(() => parseToCents('')).toThrow(MonetaryPrecisionError);
      expect(() => parseToCents('abc')).toThrow(MonetaryPrecisionError);
      expect(() => parseToCents('12.34.56')).toThrow(MonetaryPrecisionError);
      expect(() => parseToCents('1e5')).toThrow(MonetaryPrecisionError);
    });

    it('rejects JavaScript numbers passed instead of decimal strings', () => {
      expect(() => parseToCents(100.5 as any)).toThrow(MonetaryPrecisionError);
      expect(() => parseToCents(100.5 as any)).toThrow(
        /JavaScript numbers are prohibited for financial calculations/
      );
      expect(() => parseToCents(0 as any)).toThrow(MonetaryPrecisionError);
    });

    it('rejects amounts exceeding NUMERIC(14, 2) maximum capacity (999,999,999,999.99)', () => {
      // 999,999,999,999.99 is valid (under one trillion)
      expect(parseToCents('999999999999.99')).toBe(999_999_999_999_99n);

      // 1,000,000,000,000.00 exceeds capacity
      expect(() => parseToCents('1000000000000.00')).toThrow(MonetaryPrecisionError);
    });
  });

  describe('JSON Serialization of Public Monetary DTOs', () => {
    it('serializes and deserializes Money objects without BigInt runtime errors', () => {
      const money: Money = { amount: '999999999999.99', currency: 'USD' };
      const json = JSON.stringify(money);
      expect(json).toBe('{"amount":"999999999999.99","currency":"USD"}');
      const parsed = JSON.parse(json);
      expect(parsed).toEqual(money);
    });

    it('serializes and deserializes representative financial DTOs', () => {
      const transactionDto = {
        id: 'c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
        userId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        date: '2026-10-28',
        amount: '1250.50',
        currency: 'USD' as const,
        type: 'EXPENSE' as const,
        categoryId: 'd3eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
        createdAt: '2026-10-28T00:00:00.000Z',
        updatedAt: '2026-10-28T00:00:00.000Z',
      };

      const budgetDto = {
        id: 'e4eebc99-9c0b-4ef8-bb6d-6bb9bd380a55',
        userId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        categoryId: 'd3eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
        currency: 'EGP' as const,
        month: '2026-10',
        amount: '50000.00',
        warningThreshold: 80,
        criticalThreshold: 100,
        createdAt: '2026-10-28T00:00:00.000Z',
        updatedAt: '2026-10-28T00:00:00.000Z',
      };

      const savingsTargetDto = {
        id: 'f5eebc99-9c0b-4ef8-bb6d-6bb9bd380a66',
        userId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        title: 'Emergency Reserve',
        currency: 'SYP' as const,
        targetAmount: '1000000.00',
        currentAmount: '250000.00',
        createdAt: '2026-10-28T00:00:00.000Z',
        updatedAt: '2026-10-28T00:00:00.000Z',
      };

      const cashFlowDto = {
        currency: 'USD' as const,
        totalIncome: '5000.00',
        totalExpenses: '3200.00',
        netCashFlow: '1800.00',
        savingsRatePercentage: 36,
      };

      // Verify no BigInt serialization TypeError occurs
      expect(() => JSON.stringify(transactionDto)).not.toThrow();
      expect(() => JSON.stringify(budgetDto)).not.toThrow();
      expect(() => JSON.stringify(savingsTargetDto)).not.toThrow();
      expect(() => JSON.stringify(cashFlowDto)).not.toThrow();

      const roundTrippedTx = JSON.parse(JSON.stringify(transactionDto));
      expect(roundTrippedTx.amount).toBe('1250.50');
      expect(typeof roundTrippedTx.amount).toBe('string');
    });
  });

  describe('Exact Decimal Arithmetic (No Floating-Point Drift)', () => {
    it('computes 0.10 + 0.20 = 0.30 exactly without IEEE-754 binary drift', () => {
      const a: Money = { amount: '0.10', currency: 'USD' };
      const b: Money = { amount: '0.20', currency: 'USD' };
      const result = addMoney(a, b);
      expect(result.amount).toBe('0.30');
      expect(result.currency).toBe('USD');
      // In JS floats: 0.1 + 0.2 = 0.30000000000000004
      expect(result.amount).not.toBe((0.1 + 0.2).toString());
    });

    it('computes exact subtraction', () => {
      const a: Money = { amount: '100.50', currency: 'EGP' };
      const b: Money = { amount: '45.25', currency: 'EGP' };
      const result = subtractMoney(a, b);
      expect(result.amount).toBe('55.25');
      expect(result.currency).toBe('EGP');
    });

    it('compares Money amounts within the same currency correctly', () => {
      const a: Money = { amount: '100.00', currency: 'SYP' };
      const b: Money = { amount: '200.00', currency: 'SYP' };
      const c: Money = { amount: '100.00', currency: 'SYP' };

      expect(compareMoney(a, b)).toBe(-1);
      expect(compareMoney(b, a)).toBe(1);
      expect(compareMoney(a, c)).toBe(0);
    });

    it('provides accurate predicate checks', () => {
      expect(isZeroMoney({ amount: '0.00', currency: 'USD' })).toBe(true);
      expect(isZeroMoney({ amount: '0.01', currency: 'USD' })).toBe(false);
      expect(isPositiveMoney({ amount: '15.00', currency: 'EGP' })).toBe(true);
      expect(isPositiveMoney({ amount: '-5.00', currency: 'EGP' })).toBe(false);
      expect(isNegativeMoney({ amount: '-5.00', currency: 'SYP' })).toBe(true);
      expect(isNegativeMoney({ amount: '0.00', currency: 'SYP' })).toBe(false);
    });
  });

  describe('Strict Currency Isolation Rules (AGENTS.md §5.2, FR-FIN-011)', () => {
    it('throws CurrencyMismatchError when adding amounts with different currencies', () => {
      const usd: Money = { amount: '50.00', currency: 'USD' };
      const egp: Money = { amount: '50.00', currency: 'EGP' };

      expect(() => addMoney(usd, egp)).toThrow(CurrencyMismatchError);
      expect(() => addMoney(usd, egp)).toThrow(/Strict Currency Isolation Violation/);
    });

    it('throws CurrencyMismatchError when subtracting amounts with different currencies', () => {
      const egp: Money = { amount: '100.00', currency: 'EGP' };
      const syp: Money = { amount: '50.00', currency: 'SYP' };

      expect(() => subtractMoney(egp, syp)).toThrow(CurrencyMismatchError);
    });

    it('throws CurrencyMismatchError when comparing amounts with different currencies', () => {
      const usd: Money = { amount: '100.00', currency: 'USD' };
      const syp: Money = { amount: '100.00', currency: 'SYP' };

      expect(() => compareMoney(usd, syp)).toThrow(CurrencyMismatchError);
    });
  });

  describe('Separation of Storage Precision from Display Formatting', () => {
    it('formats USD with 2 decimal places and $ symbol', () => {
      const m: Money = { amount: '1250.50', currency: 'USD' };
      const enDisplay = formatMoneyDisplay(m, 'en');
      expect(enDisplay).toBe('$1,250.50');
    });

    it('formats EGP with 2 decimal places and localized symbol', () => {
      const m: Money = { amount: '1250.50', currency: 'EGP' };
      const enDisplay = formatMoneyDisplay(m, 'en');
      expect(enDisplay).toBe('EGP 1,250.50');

      const arDisplay = formatMoneyDisplay(m, 'ar');
      expect(arDisplay).toContain('ج.م');
    });

    it('formats SYP: 0 decimals for whole cash amounts, 2 decimals when fractional', () => {
      // Whole cash amount -> 0 decimals
      const whole: Money = { amount: '250.00', currency: 'SYP' };
      const wholeEn = formatMoneyDisplay(whole, 'en');
      expect(wholeEn).toBe('SYP 250');

      const wholeAr = formatMoneyDisplay(whole, 'ar');
      // New Syrian Pound only: the old pound abbreviation must never be shown.
      expect(wholeAr).toContain('SYP');
      expect(wholeAr).not.toContain('ل.س');

      // Fractional amount -> 2 decimals
      const frac: Money = { amount: '250.50', currency: 'SYP' };
      const fracEn = formatMoneyDisplay(frac, 'en');
      expect(fracEn).toBe('SYP 250.50');

      const fracAr = formatMoneyDisplay(frac, 'ar');
      expect(fracAr).toContain('SYP');
      expect(fracAr).not.toContain('ل.س');
    });

    it('handles negative monetary display correctly', () => {
      const neg: Money = { amount: '-45.00', currency: 'USD' };
      expect(formatMoneyDisplay(neg, 'en')).toBe('-$45.00');
    });

    it('keeps the sign and the symbol inside one left-to-right isolate in Arabic', () => {
      // Without the isolate the bidi algorithm put the minus at the end of the
      // amount: "$ 120.00-" instead of "-120.00 $".
      const neg: Money = { amount: '-45.00', currency: 'USD' };
      const ar = formatMoneyDisplay(neg, 'ar');
      expect(ar).toBe('\u2066-45.00 $\u2069');
      expect(formatMoneyDisplay({ amount: '45.00', currency: 'USD' }, 'ar')).toBe('\u206645.00 $\u2069');
    });
  });
});
