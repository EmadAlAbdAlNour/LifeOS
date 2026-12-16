// Life OS — The percentage a progress bar prints and announces
//
// Kept out of the component so the wording and the number can be checked
// without mounting React: the bar's visible label and its aria-label are the
// only two places a percentage leaves the component.

import { resolveTranslation, type SupportedLocale } from '@/lib/i18n/plural';
import { formatNumber } from '@/lib/i18n/format-duration';

/** "62%" in both languages: Latin digits, sign on the right of them. */
export function formatPercentLabel(percentage: number, locale: SupportedLocale): string {
  return `${formatNumber(percentage, locale)}%`;
}

/** The bar's spoken label, in the page's language. */
export function progressAriaLabel(percentage: number, locale: SupportedLocale): string {
  return resolveTranslation(locale, 'progress.complete', { count: percentage });
}
