import { describe, expect, it } from 'vitest';
import {
  moneySchema,
  nonNegativeDecimalAmountSchema,
  positiveDecimalAmountSchema,
  signedDecimalAmountSchema,
  supportedCurrencySchema,
} from '../src/common';

describe('Monetary Validation Schemas (packages/validation)', () => {
  describe('supportedCurrencySchema', () => {
    it('accepts USD, EGP, and SYP (New Syrian Pound only)', () => {
      expect(supportedCurrencySchema.parse('USD')).toBe('USD');
      expect(supportedCurrencySchema.parse('EGP')).toBe('EGP');
      expect(supportedCurrencySchema.parse('SYP')).toBe('SYP');
    });

    it('rejects unsupported currencies and historical old-denomination markers', () => {
      expect(() => supportedCurrencySchema.parse('EUR')).toThrow();
      expect(() => supportedCurrencySchema.parse('GBP')).toThrow();
      expect(() => supportedCurrencySchema.parse('OLD_SYP')).toThrow();
      expect(() => supportedCurrencySchema.parse('SYP_OLD')).toThrow();
      expect(() => supportedCurrencySchema.parse('')).toThrow();
    });
  });

  describe('positiveDecimalAmountSchema', () => {
    it('accepts valid positive decimal strings up to 2 decimal places and 12 integer digits', () => {
      expect(positiveDecimalAmountSchema.parse('0.01')).toBe('0.01');
      expect(positiveDecimalAmountSchema.parse('100.50')).toBe('100.50');
      expect(positiveDecimalAmountSchema.parse('1250')).toBe('1250');
      expect(positiveDecimalAmountSchema.parse('999999999999.99')).toBe('999999999999.99');
    });

    it('rejects zero or negative values', () => {
      expect(() => positiveDecimalAmountSchema.parse('0.00')).toThrow();
      expect(() => positiveDecimalAmountSchema.parse('0')).toThrow();
      expect(() => positiveDecimalAmountSchema.parse('-50.00')).toThrow();
    });

    it('rejects more than 2 decimal digits', () => {
      expect(() => positiveDecimalAmountSchema.parse('10.001')).toThrow();
      expect(() => positiveDecimalAmountSchema.parse('0.1234')).toThrow();
    });

    it('rejects more than 12 integer digits (NUMERIC(14, 2) boundary)', () => {
      // 13 integer digits
      expect(() => positiveDecimalAmountSchema.parse('1000000000000.00')).toThrow();
    });

    it('rejects scientific notation and non-numeric characters', () => {
      expect(() => positiveDecimalAmountSchema.parse('1e5')).toThrow();
      expect(() => positiveDecimalAmountSchema.parse('100,50')).toThrow();
      expect(() => positiveDecimalAmountSchema.parse('$100')).toThrow();
      expect(() => positiveDecimalAmountSchema.parse('abc')).toThrow();
    });
  });

  describe('nonNegativeDecimalAmountSchema & signedDecimalAmountSchema', () => {
    it('accepts zero in nonNegativeDecimalAmountSchema', () => {
      expect(nonNegativeDecimalAmountSchema.parse('0.00')).toBe('0.00');
      expect(nonNegativeDecimalAmountSchema.parse('0')).toBe('0');
    });

    it('accepts negative values in signedDecimalAmountSchema', () => {
      expect(signedDecimalAmountSchema.parse('-1250.50')).toBe('-1250.50');
      expect(signedDecimalAmountSchema.parse('+50.00')).toBe('+50.00');
    });
  });

  describe('moneySchema', () => {
    it('accepts valid Money objects with strict currency qualification', () => {
      const valid = moneySchema.parse({
        amount: '1250.50',
        currency: 'USD',
      });
      expect(valid.amount).toBe('1250.50');
      expect(valid.currency).toBe('USD');
    });

    it('rejects JavaScript numbers passed instead of decimal strings', () => {
      expect(() => positiveDecimalAmountSchema.parse(100.5 as any)).toThrow();
      expect(() => nonNegativeDecimalAmountSchema.parse(0 as any)).toThrow();
      expect(() => signedDecimalAmountSchema.parse(-45.25 as any)).toThrow();
      expect(() =>
        moneySchema.parse({
          amount: 100.5 as any,
          currency: 'USD',
        })
      ).toThrow();
    });

    it('strips extra unrecognized fields to prevent mass assignment (NFR-VAL-002)', () => {
      const parsed = moneySchema.parse({
        amount: '100.00',
        currency: 'USD',
        extraField: 'prohibited',
        isAdmin: true,
      });
      expect(parsed).toEqual({
        amount: '100.00',
        currency: 'USD',
      });
      expect((parsed as any).extraField).toBeUndefined();
      expect((parsed as any).isAdmin).toBeUndefined();
    });
  });
});

