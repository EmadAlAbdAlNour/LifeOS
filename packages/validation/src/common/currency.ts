// Life OS — Currency Validation Schema
// Supported Currencies: USD, EGP, SYP (New Syrian Pound only).

import { SUPPORTED_CURRENCIES, type SupportedCurrency } from '@lifeos/contracts';
import { z } from 'zod';

export const supportedCurrencySchema = z.enum(SUPPORTED_CURRENCIES, {
  errorMap: () => ({
    message: 'VALIDATION_INVALID_CURRENCY',
  }),
});

export type ValidatedSupportedCurrency = SupportedCurrency;
