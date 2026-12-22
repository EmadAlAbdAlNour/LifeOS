import 'server-only';

import { hashRateLimitKey } from '@/lib/auth/rate-limit';

/**
 * Build a reusable phrase shape without persisting the user's text.
 * Values such as amounts, dates, times and numeric identifiers become slots.
 * The resulting shape is HMACed before it reaches PostgreSQL.
 */
export function hashCapturePattern(text: string, locale: 'ar' | 'en'): string {
  let value = text.normalize('NFKC').toLocaleLowerCase(locale);
  value = value
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/\b\d{4}-\d{1,2}-\d{1,2}\b/g, ' date ')
    .replace(/\b\d{1,2}:\d{2}\b/g, ' time ')
    .replace(/\b\d+(?:[.,]\d{1,2})?\b/g, ' number ')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/[\u200e\u200f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim().replace(/\s+/g, ' ');
  if (!value) throw new Error('CAPTURE_LEARNING_EMPTY_PATTERN');
  return hashRateLimitKey('capture_learning_pattern_v1', locale + ':' + value);
}

export function hashCaptureContributor(userId: string): string {
  return hashRateLimitKey('capture_learning_contributor_v1', userId);
}
