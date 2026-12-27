// Life OS — Personal Finances Data Transfer Objects (DTOs)
// Standards: FR-FIN-001 through FR-FIN-012

import type { SupportedCurrency } from '../common/currency';
import type { PaginationParams } from '../common/pagination';
import type { ISODateString, UUID } from '../common/types';
import type { Budget, FinanceCategory, MonthlyCashFlowSummary, SavingsTarget, Transaction, TransactionType } from './types';

export interface CreateCategoryInput {
  readonly name: string;
  readonly type: TransactionType;
  readonly parentCategoryId?: UUID | null;
  readonly icon?: string | null;
  readonly color?: string | null;
}

export interface UpdateCategoryInput {
  readonly name?: string;
  readonly parentCategoryId?: UUID | null;
  readonly icon?: string | null;
  readonly color?: string | null;
}

export interface CreateTransactionInput {
  readonly date: ISODateString; // YYYY-MM-DD
  readonly amount: string; // Exact decimal string
  readonly currency: SupportedCurrency; // 'USD' | 'EGP' | 'SYP'
  readonly type: TransactionType;
  readonly categoryId: UUID;
  readonly projectId?: UUID | null;
  readonly accountId?: UUID | null;
  readonly paymentMethod?: string | null;
  readonly description?: string | null;
}

export interface UpdateTransactionInput {
  readonly date?: ISODateString;
  readonly amount?: string;
  readonly currency?: SupportedCurrency;
  readonly type?: TransactionType;
  readonly categoryId?: UUID;
  readonly projectId?: UUID | null;
  readonly accountId?: UUID | null;
  readonly paymentMethod?: string | null;
  readonly description?: string | null;
}

export interface SetBudgetInput {
  readonly categoryId: UUID;
  readonly currency: SupportedCurrency;
  readonly month: string; // YYYY-MM
  readonly amount: string;
  readonly warningThreshold?: number;
  readonly criticalThreshold?: number;
}

export interface CreateSavingsTargetInput {
  readonly goalId?: UUID | null;
  readonly title: string;
  readonly currency: SupportedCurrency;
  readonly targetAmount: string;
  readonly currentAmount?: string;
  readonly targetDate?: ISODateString | null;
}

export interface UpdateSavingsTargetInput {
  readonly goalId?: UUID | null;
  readonly title?: string;
  readonly targetAmount?: string;
  readonly currentAmount?: string;
  readonly targetDate?: ISODateString | null;
}

export interface TransactionQueryFilter extends PaginationParams {
  readonly currency?: SupportedCurrency;
  readonly type?: TransactionType;
  readonly categoryId?: UUID;
  readonly projectId?: UUID;
  readonly startDate?: ISODateString;
  readonly endDate?: ISODateString;
}

export type FinanceCategoryDto = FinanceCategory;
export type TransactionDto = Transaction;
export type BudgetDto = Budget;
export type SavingsTargetDto = SavingsTarget;
export type MonthlyCashFlowSummaryDto = MonthlyCashFlowSummary;
