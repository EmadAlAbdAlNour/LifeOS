import { describe, expect, it } from 'vitest';
import {
  centsToDecimal,
  decimalToCents,
  isValidIsoDate,
  normalizeMoney,
} from '../src/lib/finance-money';

describe('finance money arithmetic', () => {
  it('parses decimal strings into exact integer cents', () => {
    expect(decimalToCents('0.10')).toBe(10n);
    expect(decimalToCents('0.20')).toBe(20n);
    expect(decimalToCents('1234.56')).toBe(123456n);
    expect(decimalToCents('-0.50')).toBe(-50n);
    expect(decimalToCents('not-money')).toBeNull();
    expect(decimalToCents('1.234')).toBeNull();
  });

  it('adds and formats money without floating-point drift', () => {
    const total = (decimalToCents('0.10') ?? 0n) + (decimalToCents('0.20') ?? 0n);
    expect(centsToDecimal(total)).toBe('0.30');
    expect(centsToDecimal(-50n)).toBe('-0.50');
    expect(centsToDecimal(0n)).toBe('0.00');
  });

  it('rounds typed third decimals half-up and enforces positive amounts', () => {
    expect(normalizeMoney('120.505')).toBe('120.51');
    expect(normalizeMoney('120.504')).toBe('120.50');
    expect(normalizeMoney('0')).toBeNull();
    expect(normalizeMoney('0.001')).toBeNull();
    expect(normalizeMoney('-1')).toBeNull();
    expect(normalizeMoney('1e3')).toBeNull();
    expect(normalizeMoney('0', true)).toBe('0.00');
  });

  it('enforces the NUMERIC(14,2) amount ceiling', () => {
    expect(normalizeMoney('999999999999.99')).toBe('999999999999.99');
    expect(normalizeMoney('999999999999.999')).toBeNull();
    expect(normalizeMoney('1000000000000.00')).toBeNull();
  });
});

describe('savings target calendar dates', () => {
  it('accepts valid calendar dates, including leap days', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-12-21')).toBe(true);
  });

  it('rejects impossible dates and malformed formats', () => {
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('2026-04-31')).toBe(false);
    expect(isValidIsoDate('26-04-01')).toBe(false);
    expect(isValidIsoDate('0000-01-01')).toBe(false);
  });
});
