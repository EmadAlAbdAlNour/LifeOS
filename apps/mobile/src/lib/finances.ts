// Life OS Mobile — Finance Category Selection Helpers
// Standards: FR-FIN-001, FR-FIN-004
//
// A category belongs to exactly one transaction type (EXPENSE or INCOME), and
// Transaction.categoryId is a required foreign key. The mobile form used to
// send free text plus a placeholder id that cannot exist, so every save failed.
// These helpers keep the form pointed at a real category.

import { DEFAULT_FINANCE_CATEGORIES } from '@lifeos/contracts';
import type { FinanceCategoryDto, TransactionType } from '@lifeos/contracts';
import type { SupportedLocale } from './i18n';

export function categoriesForType(
  categories: readonly FinanceCategoryDto[],
  type: TransactionType
): FinanceCategoryDto[] {
  return categories.filter((category) => category.type === type);
}

/**
 * The id to keep selected: the current one when it belongs to the chosen type,
 * otherwise the first category of that type, or '' when the type has none.
 */
export function nextSelectedCategoryId(
  categories: readonly FinanceCategoryDto[],
  type: TransactionType,
  selectedId: string
): string {
  const typed = categoriesForType(categories, type);
  if (typed.length === 0) return '';
  return typed.some((category) => category.id === selectedId) ? selectedId : typed[0].id;
}

/**
 * The built-in categories are seeded once, at sign-up, in whichever language the
 * account was created in, and the row stores that single name. So a user who
 * signs up in Arabic keeps Arabic category names after switching the app to
 * English. Map the built-ins back to the active language by name; a category the
 * user named themselves keeps the words they typed.
 */
const BUILT_IN_CATEGORY_NAMES = new Map<string, Record<SupportedLocale, string>>();
for (const category of DEFAULT_FINANCE_CATEGORIES) {
  const names = { ar: category.nameAr, en: category.nameEn };
  BUILT_IN_CATEGORY_NAMES.set(category.nameAr, names);
  BUILT_IN_CATEGORY_NAMES.set(category.nameEn, names);
}

export function localizedCategoryName(name: string, locale: SupportedLocale): string {
  const builtIn = BUILT_IN_CATEGORY_NAMES.get(name.trim());
  return builtIn ? builtIn[locale] : name;
}

/** Category id to name, so budget and transaction rows show a name, not a UUID. */
export function categoryNameMap(
  categories: readonly FinanceCategoryDto[],
  locale: SupportedLocale
): Map<string, string> {
  return new Map(
    categories.map((category) => [category.id, localizedCategoryName(category.name, locale)])
  );
}

export function categoryNameFor(
  names: Map<string, string>,
  categoryId: string | null | undefined,
  fallback: string
): string {
  if (!categoryId) return fallback;
  return names.get(categoryId) ?? fallback;
}
