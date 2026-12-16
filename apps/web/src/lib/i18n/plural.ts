// Life OS — Translation resolution, including count grammar
//
// Kept out of the provider so it can be tested directly: the plural selection
// is the part that has to be right, and it needs no React to be checked.

import enDict from '../../locales/en.json';
import arDict from '../../locales/ar.json';
import { isolateBidiRuns } from './bidi';

export type SupportedLocale = 'en' | 'ar';

// One numeral system per locale, everywhere: Arabic strings carry Arabic-Indic
// digits, English strings carry Latin ones. Interpolated numbers used to go in
// as raw JS numbers, which is why one screen mixed "6", "٦" and "١".
const NUMBER_LOCALE_TAGS: Record<SupportedLocale, string> = { en: 'en-GB', ar: 'ar-EG' };

const dictionaries: Record<SupportedLocale, Record<string, unknown>> = {
  en: enDict as Record<string, unknown>,
  ar: arDict as Record<string, unknown>,
};

// Arabic counts are six categories, not two, and the noun changes with each:
// "بند واحد" for one, "بندين" for two, "بنود" for three to ten, and the bare
// singular for eleven and up. A formatter that drops a number in front of a
// fixed noun therefore reads wrong at zero, one, two and eleven-plus, which is
// most of the range. So an entry that names a counted thing is not a string:
// it is a map of CLDR category to form, and resolution picks the form from the
// number that the entry is about.
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

export type PluralForms = Partial<Record<PluralCategory, string>>;

// A fraction like "{closed} of {total} items" agrees with the total, not with
// the part, so the number that selects the form is the first one of these that
// the call actually passes.
const PLURAL_SELECTORS = ['count', 'total', 'days'] as const;

const PLURAL_RULES: Record<SupportedLocale, Intl.PluralRules> = {
  en: new Intl.PluralRules('en-GB'),
  ar: new Intl.PluralRules('ar-EG'),
};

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
    count === undefined ? 'other' : (PLURAL_RULES[locale].select(count) as PluralCategory);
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

  // Fallback to English if the key is missing in the active locale, then to the
  // raw path so a missing string shows up instead of rendering blank.
  if (template === undefined) {
    template = selectForm(getNestedEntry(dictionaries.en, path), locale, count);
  }

  if (template === undefined) {
    return path;
  }

  if (params) {
    // Digits are Latin in both languages: Arabic-Indic numerals at small sizes are
  // ambiguous, and this is the one place interpolated counts are rendered.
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
  // and numbers; without isolation the bidi algorithm reverses those runs. The
  // English dictionary needs nothing, so this is the one locale-gated step.
  return locale === 'ar' ? isolateBidiRuns(template) : template;
}
