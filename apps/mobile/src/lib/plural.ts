// Life OS Mobile — Translation resolution, including count grammar
//
// The same mechanism as the web app: an entry that names a counted thing is a
// map of CLDR category to form, and the form is chosen from the number the
// entry is about. Arabic has six categories, so a fixed noun after a number
// reads wrong at zero, one, two and eleven-plus.

import type { SupportedLocale } from './i18n';
import { isolateBidiRuns } from './bidi';
import enDict from '../locales/en.json';
import arDict from '../locales/ar.json';

const dictionaries: Record<SupportedLocale, Record<string, unknown>> = {
  en: enDict as Record<string, unknown>,
  ar: arDict as Record<string, unknown>,
};

export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

export type PluralForms = Partial<Record<PluralCategory, string>>;

// A fraction like "{closed} of {total} items" agrees with the total, not with
// the part, so the number that selects the form is the first one of these that
// the call passes.
const PLURAL_SELECTORS = ['count', 'total', 'days'] as const;

// The category is chosen here rather than through Intl.PluralRules. That
// constructor does not exist in the Hermes build the release APK ships:
// libhermesvm.so carries NumberFormat, DateTimeFormat and Collator and carries
// no PluralRules at all. Constructing it at module scope aborted the process
// before React could draw, which is what killed the app on launch. These are
// the CLDR cardinal rules for the two locales we ship, so the categories are
// the ones Intl.PluralRules selected.
function pluralCategory(locale: SupportedLocale, count: number): PluralCategory {
  // CLDR selects on integers for these locales; a fraction is "other" in both.
  if (!Number.isInteger(count)) return 'other';
  if (locale !== 'ar') return count === 1 ? 'one' : 'other';
  if (count === 0) return 'zero';
  if (count === 1) return 'one';
  if (count === 2) return 'two';
  const mod100 = count % 100;
  if (mod100 >= 3 && mod100 <= 10) return 'few';
  if (mod100 >= 11 && mod100 <= 99) return 'many';
  return 'other';
}

// One numeral system per locale, the same tags the web app uses: Arabic strings
// carry Arabic-Indic digits, English ones Latin digits. Without this a Cairo
// user saw "باقي 3 بنود" on the phone and "باقي ٣ بنود" in the browser.
const NUMBER_LOCALE_TAGS: Record<SupportedLocale, string> = { en: 'en-GB', ar: 'ar-EG' };

function getNestedEntry(obj: Record<string, unknown>, path: string): string | PluralForms | undefined {
  const parts = path.split('.');
  let current: unknown = obj;

  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }

  if (typeof current === 'string') return current;
  if (current && typeof current === 'object' && !Array.isArray(current)) {
    return current as PluralForms;
  }
  return undefined;
}

function pluralCount(params?: Record<string, string | number>): number | undefined {
  if (!params) return undefined;
  for (const key of PLURAL_SELECTORS) {
    const value = params[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return undefined;
}

function selectForm(
  entry: string | PluralForms | undefined,
  locale: SupportedLocale,
  count: number | undefined
): string | undefined {
  if (entry === undefined) return undefined;
  if (typeof entry === 'string') return entry;
  const category: PluralCategory =
    count === undefined ? 'other' : pluralCategory(locale, count);
  return entry[category] ?? entry.other;
}

export function resolveTranslation(
  locale: SupportedLocale,
  path: string,
  params?: Record<string, string | number>
): string {
  const activeDict = dictionaries[locale] || dictionaries.en;
  const count = pluralCount(params);
  let template = selectForm(getNestedEntry(activeDict, path), locale, count);

  if (template === undefined) {
    template = selectForm(getNestedEntry(dictionaries.en, path), locale, count);
  }

  if (template === undefined) {
    return path;
  }

  if (params) {
    const numbers = new Intl.NumberFormat(NUMBER_LOCALE_TAGS[locale] ?? 'en-GB', {
    useGrouping: false,
    numberingSystem: 'latn',
  });
    for (const [k, v] of Object.entries(params)) {
      const rendered = typeof v === 'number' ? numbers.format(v) : String(v);
      template = template.replace(new RegExp(`\\{${k}\\}`, 'g'), rendered);
    }
  }

  // Arabic is right-to-left and its strings carry Latin product names, codes
  // and numbers; without isolation the bidi algorithm reverses those runs. Same
  // rule as the web client, applied at the same single point.
  return locale === 'ar' ? isolateBidiRuns(template) : template;
}
