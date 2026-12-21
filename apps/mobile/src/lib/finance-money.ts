import { formatAmount } from './edit-forms';

/** Parse a trusted decimal amount into integer cents; invalid strings stay invalid. */
export function decimalToCents(value: string): bigint | null {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) return null;
  const cents = BigInt(match[2]) * 100n + BigInt((match[3] ?? '').padEnd(2, '0'));
  return match[1] === '-' ? -cents : cents;
}

/** Format integer cents as an exact decimal string with two fractional digits. */
export function centsToDecimal(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  return `${negative ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`;
}

/** Normalize user-entered money to NUMERIC(14,2) text, optionally allowing zero. */
export function normalizeMoney(value: string, allowZero = false): string | null {
  const raw = value.trim();
  if (!/^\d+(?:\.\d*)?$/.test(raw)) return null;
  const normalized = formatAmount(raw);
  const [whole] = normalized.split('.');
  const cents = decimalToCents(normalized);
  if (cents === null) return null;
  if ((!allowZero && cents <= 0n) || (allowZero && cents < 0n) || BigInt(whole) > 999999999999n) return null;
  return normalized;
}

/** Strict calendar validation for the optional savings-target deadline. */
export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
