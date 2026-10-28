// Life OS — Personal Finances Domain Types
// Standards: FR-FIN-001 through FR-FIN-012, AGENTS.md §5

import type { SupportedCurrency } from '../common/currency';
import type { ISODateString, ISODateTimeString, UUID } from '../common/types';

export const TRANSACTION_TYPES = ['INCOME', 'EXPENSE'] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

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
