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
    // New Syrian Pound only: the old pound abbreviation must never be shown,
    // so SYP amounts render with the explicit code in both locales.
    symbolEn: 'SYP',
    symbolAr: 'SYP',
    storageDecimals: 2,
    displayDecimals: 0,
    dynamicCashDecimals: true,
  },
};

/**
 * The single label every surface uses for a currency (select options, currency
 * switchers, settings). Kept here so web, mobile and the API cannot drift apart.
 */
export function formatCurrencyLabel(code: SupportedCurrency, locale: 'en' | 'ar' = 'en'): string {
  switch (code) {
    case 'USD':
      return locale === 'ar' ? 'دولار أمريكي ($)' : 'USD ($)';
    case 'EGP':
      return locale === 'ar' ? 'جنيه مصري (ج.م)' : 'EGP (E£)';
    case 'SYP':
      return locale === 'ar' ? 'SYP (ليرة سورية جديدة)' : 'SYP (New Syrian Pound)';
    default:
      return code;
  }
}

export function isSupportedCurrency(val: unknown): val is SupportedCurrency {
  return typeof val === 'string' && (SUPPORTED_CURRENCIES as readonly string[]).includes(val);
}
