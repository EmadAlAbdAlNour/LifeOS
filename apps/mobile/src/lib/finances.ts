// Life OS Mobile — Finance Category Selection Helpers
// Standards: FR-FIN-001, FR-FIN-004
//
// A category belongs to exactly one transaction type (EXPENSE or INCOME), and
// Transaction.categoryId is a required foreign key. The mobile form used to
// send free text plus a placeholder id that cannot exist, so every save failed.
// These helpers keep the form pointed at a real category.

import type { FinanceCategoryDto, TransactionType } from '@lifeos/contracts';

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

/** Category id to name, so budget and transaction rows show a name, not a UUID. */
export function categoryNameMap(
  categories: readonly FinanceCategoryDto[]
): Map<string, string> {
  return new Map(categories.map((category) => [category.id, category.name]));
}

export function categoryNameFor(
  names: Map<string, string>,
  categoryId: string | null | undefined,
  fallback: string
): string {
  if (!categoryId) return fallback;
  return names.get(categoryId) ?? fallback;
}
