// Life OS — Personal Finances Domain Types
// Standards: FR-FIN-001 through FR-FIN-012, AGENTS.md §5

import type { SupportedCurrency } from '../common/currency';
import type { ISODateString, ISODateTimeString, UUID } from '../common/types';

export const TRANSACTION_TYPES = ['INCOME', 'EXPENSE'] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

/**
 * Categories seeded for every new account (FR-FIN-004). Transaction.categoryId
 * is required with onDelete: Restrict, so without these a new user cannot
 * record a first transaction at all.
 */
export interface DefaultFinanceCategory {
  readonly nameEn: string;
  readonly nameAr: string;
  readonly type: TransactionType;
}

export const DEFAULT_FINANCE_CATEGORIES: readonly DefaultFinanceCategory[] = [
  { nameEn: 'Food', nameAr: 'طعام', type: 'EXPENSE' },
  { nameEn: 'Transport', nameAr: 'مواصلات', type: 'EXPENSE' },
  { nameEn: 'Bills', nameAr: 'فواتير', type: 'EXPENSE' },
  { nameEn: 'Health', nameAr: 'صحة', type: 'EXPENSE' },
  { nameEn: 'Other', nameAr: 'أخرى', type: 'EXPENSE' },
  { nameEn: 'Salary', nameAr: 'راتب', type: 'INCOME' },
  { nameEn: 'Other', nameAr: 'أخرى', type: 'INCOME' },
];

export interface FinanceCategory {
  readonly id: UUID;
  readonly userId: UUID;
  readonly name: string;
  readonly type: TransactionType;
  /** Null for top-level parent categories, set for subcategories */
  readonly parentCategoryId?: UUID | null;
  readonly icon?: string | null;
  readonly color?: string | null;
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
}

export interface Transaction {
  readonly id: UUID;
  readonly userId: UUID;
  readonly date: ISODateString; // YYYY-MM-DD
  /** Exact decimal string (e.g. "125.50"). Never JS floating-point. */
  readonly amount: string;
  /** Explicit ISO currency code strictly in ['USD', 'EGP', 'SYP'] (New SYP only) */
  readonly currency: SupportedCurrency;
  readonly type: TransactionType;
  readonly categoryId: UUID;
  readonly projectId?: UUID | null;
  readonly project?: { readonly id: UUID; readonly name: string } | null;
  /** Deprecated, see ADR-0002; never populated by new code. */
  readonly accountId?: UUID | null;
  readonly paymentMethod?: string | null;
  readonly description?: string | null;
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
}

export interface Budget {
  readonly id: UUID;
  readonly userId: UUID;
  readonly categoryId: UUID;
  readonly currency: SupportedCurrency;
  /** Month in YYYY-MM format */
  readonly month: string;
  readonly amount: string;
  /** Percentage thresholds (e.g. 80 and 100) */
  readonly warningThreshold: number;
  readonly criticalThreshold: number;
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
}

export interface SavingsTarget {
  readonly id: UUID;
  readonly userId: UUID;
  readonly title: string;
  readonly currency: SupportedCurrency;
  readonly targetAmount: string;
  readonly currentAmount: string;
  readonly targetDate?: ISODateString | null;
  readonly goalId?: UUID | null;
  readonly goal?: { readonly id: UUID; readonly title: string } | null;
  readonly createdAt: ISODateTimeString;
  readonly updatedAt: ISODateTimeString;
}

/**
 * Monthly cash flow summary strictly segregated by currency.
 * Standard: FR-FIN-008, FR-FIN-011
 */
export interface MonthlyCashFlowSummary {
  readonly currency: SupportedCurrency;
  readonly totalIncome: string;
  readonly totalExpenses: string;
  readonly netCashFlow: string;
  /** Savings rate percentage: (Net Cash Flow / Total Income) * 100 if income > 0 */
  readonly savingsRatePercentage?: number | null;
}
