// Life OS — Exact Monetary Representation & Currency Isolation
//
// Storage: PostgreSQL NUMERIC(14, 2) mapped to Prisma.Decimal in Phase 4.
// Transport: Serializable JSON string paired with explicit SupportedCurrency.
// Precision: 14 total digits, scale 2 (up to 999,999,999,999.99, or just under one trillion currency units).
// Rules:
// 1. Floating-point numbers are strictly prohibited.
// 2. Strict currency isolation: cross-currency arithmetic is rejected.
// 3. Display formatting is decoupled from database storage.

import { CURRENCY_METADATA, isSupportedCurrency, type SupportedCurrency } from './currency';

export interface Money {
  /**
   * Exact decimal amount string with up to 2 decimal places (e.g., "1250.50", "0.00").
   * Never use JavaScript floating-point numbers for money storage or calculation.
   */
  readonly amount: string;
  /** Explicit ISO currency code (USD, EGP, or SYP) */
  readonly currency: SupportedCurrency;
}

export class CurrencyMismatchError extends Error {
  readonly code = 'CURRENCY_MISMATCH';
  constructor(currencyA: string, currencyB: string) {
    super(
      `Strict Currency Isolation Violation: Cannot perform arithmetic between ${currencyA} and ${currencyB}. Cross-currency aggregation is prohibited.`
    );
    this.name = 'CurrencyMismatchError';
  }
}

export class MonetaryPrecisionError extends Error {
  readonly code = 'MONETARY_PRECISION_ERROR';
  constructor(message: string) {
    super(message);
    this.name = 'MonetaryPrecisionError';
  }
}

// Internal scale constant: 2 decimal places = factor 100n
const SCALE_FACTOR = 100n;
const MAX_MAGNITUDE_CENTS = 999_999_999_999_99n; // 999,999,999,999.99

/**
 * Parses a decimal string (e.g., "1250.50", "-45.00", "100") into exact BigInt cents.
 * Validates maximum precision (NUMERIC(14, 2)).
 */
export function parseToCents(amountStr: string): bigint {
  if (typeof amountStr !== 'string') {
    throw new MonetaryPrecisionError(
      `Monetary amount must be a decimal string representation, received ${typeof amountStr}. JavaScript numbers are prohibited for financial calculations.`
    );
  }
  const trimmed = amountStr.trim();
  if (!trimmed) {
    throw new MonetaryPrecisionError('Monetary amount cannot be empty.');
  }

  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(trimmed);
  if (!match) {
    throw new MonetaryPrecisionError(
      `Invalid monetary decimal format: "${amountStr}". Expected standard decimal (e.g., "1250.50").`
    );
  }

  const sign = match[1] === '-' ? -1n : 1n;
  const integerPart = match[2];
  const fractionalPart = match[3] ?? '';

  if (fractionalPart.length > 2) {
    throw new MonetaryPrecisionError(
      `Monetary amount "${amountStr}" exceeds the 2-decimal scale limit of NUMERIC(14, 2).`
    );
  }

  const paddedFraction = fractionalPart.padEnd(2, '0');
  const cents = BigInt(integerPart) * SCALE_FACTOR + BigInt(paddedFraction);

  if (cents > MAX_MAGNITUDE_CENTS) {
    throw new MonetaryPrecisionError(
      `Monetary amount "${amountStr}" exceeds the NUMERIC(14, 2) maximum capacity (999,999,999,999.99).`
    );
  }

  return sign * cents;
}

/**
 * Formats BigInt cents back to exact decimal string with 2 decimal places.
 */
export function formatCentsToDecimal(cents: bigint): string {
  const isNegative = cents < 0n;
  const abs = isNegative ? -cents : cents;
  const integerPart = abs / SCALE_FACTOR;
  const remainder = abs % SCALE_FACTOR;
  const fracStr = remainder.toString().padStart(2, '0');
  return `${isNegative ? '-' : ''}${integerPart.toString()}.${fracStr}`;
}

/**
 * Factory for creating and validating a Money object.
 */
export function createMoney(amount: string, currency: SupportedCurrency): Money {
  if (!isSupportedCurrency(currency)) {
    throw new CurrencyMismatchError(String(currency), 'SUPPORTED_CURRENCIES');
  }
  // Validate format and precision
  const cents = parseToCents(amount);
  return {
    amount: formatCentsToDecimal(cents),
    currency,
  };
}

/**
 * Asserts that two Money instances share the same currency.
 * Throws CurrencyMismatchError if currencies differ.
 */
export function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) {
    throw new CurrencyMismatchError(a.currency, b.currency);
  }
}

/**
 * Adds two monetary amounts of the SAME currency with exact decimal precision.
 * Throws CurrencyMismatchError on cross-currency additions.
 */
export function addMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  const sumCents = parseToCents(a.amount) + parseToCents(b.amount);
  return {
    amount: formatCentsToDecimal(sumCents),
    currency: a.currency,
  };
}

/**
 * Subtracts Money b from Money a with exact decimal precision.
 * Throws CurrencyMismatchError on cross-currency subtractions.
 */
export function subtractMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  const diffCents = parseToCents(a.amount) - parseToCents(b.amount);
  return {
    amount: formatCentsToDecimal(diffCents),
    currency: a.currency,
  };
}

/**
 * Compares two Money amounts of the SAME currency.
 * Returns -1 if a < b, 0 if a == b, 1 if a > b.
 * Throws CurrencyMismatchError on cross-currency comparisons.
 */
export function compareMoney(a: Money, b: Money): -1 | 0 | 1 {
  assertSameCurrency(a, b);
  const aCents = parseToCents(a.amount);
  const bCents = parseToCents(b.amount);
  if (aCents < bCents) return -1;
  if (aCents > bCents) return 1;
  return 0;
}

export function isZeroMoney(money: Money): boolean {
  return parseToCents(money.amount) === 0n;
}

export function isPositiveMoney(money: Money): boolean {
  return parseToCents(money.amount) > 0n;
}

export function isNegativeMoney(money: Money): boolean {
  return parseToCents(money.amount) < 0n;
}

/**
 * Format a Money amount for client display, honoring:
 * - USD: 2 decimals with currency symbol ($)
 * - EGP: 2 decimals with localized symbol (EGP / ج.م)
 * - SYP: 0 decimals for whole cash amounts, 2 decimals when fractional (SYP / ل.س)
 * - Locale numeral and separator formatting (English LTR vs. Arabic RTL)
 */
export function formatMoneyDisplay(money: Money, locale: 'en' | 'ar'): string {
  const cents = parseToCents(money.amount);
  const isNegative = cents < 0n;
  const abs = isNegative ? -cents : cents;
  const integerPart = abs / SCALE_FACTOR;
  const remainder = abs % SCALE_FACTOR;
  const meta = CURRENCY_METADATA[money.currency];

  // SYP whole cash policy: 0 decimals if fractional cents == 0, else 2 decimals
  const showDecimals = meta.dynamicCashDecimals ? remainder !== 0n : meta.displayDecimals > 0;

  // Use Intl.NumberFormat for locale-aware grouping separators and numerals
  const numVal = Number(integerPart) + (showDecimals ? Number(remainder) / 100 : 0);

  const formattedNumber = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', {
    numberingSystem: 'latn',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
    useGrouping: true,
  }).format(numVal);

  const symbol = locale === 'ar' ? meta.symbolAr : meta.symbolEn;

  if (locale === 'ar') {
    // Arabic reads right-to-left, so the leading minus and the Latin currency
    // symbol were reordered by the bidi algorithm: "-120.00 $" came out as
    // "$ 120.00-", with the sign stranded at the end. One isolate around the
    // whole amount keeps the number, its sign and its symbol in one
    // left-to-right token wherever the amount is placed.
    const amount = isNegative ? `-${formattedNumber} ${symbol}` : `${formattedNumber} ${symbol}`;
    return `\u2066${amount}\u2069`;
  }
  // "EGP2,300.00" ran the code into the digits; a single-glyph symbol such as
  // "$" stays tight, a word-shaped code gets a space.
  const separator = symbol.length > 1 ? ' ' : '';
  return isNegative
    ? `-${symbol}${separator}${formattedNumber}`
    : `${symbol}${separator}${formattedNumber}`;
}
