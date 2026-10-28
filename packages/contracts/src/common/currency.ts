// Life OS — Supported Currencies Specification
// Confirmed Product Policy: Native support for USD, EGP, and SYP (New Syrian Pound only).
// Strict exclusion: Old Syrian Pound denomination, currency conversion, and foreign exchange APIs.

export const SUPPORTED_CURRENCIES = ['USD', 'EGP', 'SYP'] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export interface CurrencyMetadata {
  readonly code: SupportedCurrency;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly symbolEn: string;
  readonly symbolAr: string;
  /** Storage precision decimal scale in database (NUMERIC(14, 2)) */
  readonly storageDecimals: number;
  /** Default display decimals for standard currency output */
  readonly displayDecimals: number;
  /** If true, SYP whole cash amounts display with 0 decimals, or 2 when fractional */
  readonly dynamicCashDecimals?: boolean;
}

export const CURRENCY_METADATA: Record<SupportedCurrency, CurrencyMetadata> = {
  USD: {
    code: 'USD',
    nameEn: 'US Dollar',
    nameAr: 'دولار أمريكي',
    symbolEn: '$',
    symbolAr: '$',
    storageDecimals: 2,
    displayDecimals: 2,
  },
  EGP: {
    code: 'EGP',
    nameEn: 'Egyptian Pound',
    nameAr: 'جنيه مصري',
    symbolEn: 'EGP',
    symbolAr: 'ج.م',
    storageDecimals: 2,
    displayDecimals: 2,
  },
  SYP: {
    code: 'SYP',
    nameEn: 'New Syrian Pound',
    nameAr: 'ليرة سورية جديدة',
    symbolEn: 'SYP',
    symbolAr: 'ل.س',
    storageDecimals: 2,
    displayDecimals: 0,
    dynamicCashDecimals: true,
  },
};

export function isSupportedCurrency(val: unknown): val is SupportedCurrency {
  return typeof val === 'string' && (SUPPORTED_CURRENCIES as readonly string[]).includes(val);
}
