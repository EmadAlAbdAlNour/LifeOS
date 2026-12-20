// Life OS Mobile — Finance Category Selection Tests
// Standards: FR-FIN-001, FR-FIN-004

import { describe, it, expect } from 'vitest';
import type { FinanceCategoryDto } from '@lifeos/contracts';
import {
  categoriesForType,
  categoryNameFor,
  categoryNameMap,
  localizedCategoryName,
  nextSelectedCategoryId,
} from '../src/lib/finances';

const categories: FinanceCategoryDto[] = [
  { id: 'cat-food', userId: 'u1', name: 'Food', type: 'EXPENSE', parentCategoryId: null, icon: null, color: null, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' },
  { id: 'cat-bills', userId: 'u1', name: 'Bills', type: 'EXPENSE', parentCategoryId: null, icon: null, color: null, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' },
  { id: 'cat-salary', userId: 'u1', name: 'Salary', type: 'INCOME', parentCategoryId: null, icon: null, color: null, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' },
] as FinanceCategoryDto[];

describe('Mobile finance category selection', () => {
  it('filters categories by transaction type', () => {
    expect(categoriesForType(categories, 'EXPENSE').map((c) => c.name)).toEqual(['Food', 'Bills']);
    expect(categoriesForType(categories, 'INCOME').map((c) => c.name)).toEqual(['Salary']);
  });

  it('keeps a valid selection and replaces a stale one', () => {
    expect(nextSelectedCategoryId(categories, 'EXPENSE', 'cat-bills')).toBe('cat-bills');
    expect(nextSelectedCategoryId(categories, 'EXPENSE', 'cat-salary')).toBe('cat-food');
    expect(nextSelectedCategoryId(categories, 'EXPENSE', '')).toBe('cat-food');
  });

  it('never invents a placeholder id when the type has no categories', () => {
    expect(nextSelectedCategoryId([], 'EXPENSE', '')).toBe('');
    expect(nextSelectedCategoryId(categories, 'INCOME', 'cat-food')).toBe('cat-salary');
  });

  it('shows a built-in category in the language the app is in', () => {
    // Seeded at sign-up, so the stored name is the sign-up language.
    expect(localizedCategoryName('طعام', 'en')).toBe('Food');
    expect(localizedCategoryName('Food', 'ar')).toBe('طعام');
    // A category the user named keeps their own words in both languages.
    expect(localizedCategoryName('برمجيات', 'en')).toBe('برمجيات');
    expect(categoryNameMap(categories, 'ar').get('cat-food')).toBe('طعام');
  });

  it('maps category ids to names for rows', () => {
    const names = categoryNameMap(categories, 'en');
    expect(categoryNameFor(names, 'cat-food', 'Category')).toBe('Food');
    expect(categoryNameFor(names, 'missing', 'Category')).toBe('Category');
    expect(categoryNameFor(names, null, 'Category')).toBe('Category');
  });
});
