// Life OS — Personal Finances Service Layer
// Standards: FR-FIN-001 through FR-FIN-012, AGENTS.md §5, NFR-SEC-003

import {
  type BudgetDto,
  type CreateCategoryInput,
  type CreateSavingsTargetInput,
  type CreateTransactionInput,
  type FinanceCategoryDto,
  type MonthlyCashFlowSummaryDto,
  type SavingsTargetDto,
  type SetBudgetInput,
  type SupportedCurrency,
  type TransactionDto,
  type TransactionQueryFilter,
  type UpdateCategoryInput,
  type UpdateSavingsTargetInput,
  type UpdateTransactionInput,
  formatCentsToDecimal,
  parseToCents,
} from '@lifeos/contracts';
import {
  db,
  Prisma,
  type FinanceCategory,
  type Transaction,
  type Budget,
  type SavingsTarget,
} from '@lifeos/database';
import { parsePagination, ServiceError } from './base.service';
import { assertOwnedLink } from './connected.shared';

function serializeCategory(cat: FinanceCategory): FinanceCategoryDto {
  return {
    id: cat.id,
    userId: cat.userId,
    name: cat.name,
    type: cat.type as 'INCOME' | 'EXPENSE',
    parentCategoryId: cat.parentCategoryId ?? null,
    icon: cat.icon ?? null,
    color: cat.color ?? null,
    createdAt: cat.createdAt.toISOString(),
    updatedAt: cat.updatedAt.toISOString(),
  };
}

function serializeTransaction(tx: Transaction & { project?: { id: string; name: string } | null }): TransactionDto {
  return {
    id: tx.id,
    userId: tx.userId,
    date: tx.date instanceof Date ? tx.date.toISOString().slice(0, 10) : String(tx.date).slice(0, 10),
    amount: tx.amount instanceof Prisma.Decimal ? tx.amount.toFixed(2) : String(tx.amount),
    currency: tx.currency as SupportedCurrency,
    type: tx.type as 'INCOME' | 'EXPENSE',
    categoryId: tx.categoryId,
    projectId: tx.projectId ?? null,
    project: tx.project ?? null,
    accountId: tx.accountId ?? null,
    paymentMethod: tx.paymentMethod ?? null,
    description: tx.description ?? null,
    createdAt: tx.createdAt.toISOString(),
    updatedAt: tx.updatedAt.toISOString(),
  };
}

function serializeBudget(b: Budget & { warningThreshold?: number; criticalThreshold?: number }): BudgetDto {
  return {
    id: b.id,
    userId: b.userId,
    categoryId: b.categoryId,
    currency: b.currency as SupportedCurrency,
    month: b.month,
    amount: b.amount instanceof Prisma.Decimal ? b.amount.toFixed(2) : String(b.amount),
    warningThreshold: b.warningThreshold,
    criticalThreshold: b.criticalThreshold,
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}

function serializeSavingsTarget(st: SavingsTarget & { goal?: { id: string; title: string } | null }): SavingsTargetDto {
  return {
    id: st.id,
    userId: st.userId,
    title: st.title,
    currency: st.currency as SupportedCurrency,
    targetAmount: st.targetAmount instanceof Prisma.Decimal ? st.targetAmount.toFixed(2) : String(st.targetAmount),
    currentAmount: st.currentAmount instanceof Prisma.Decimal ? st.currentAmount.toFixed(2) : String(st.currentAmount),
    targetDate: st.targetDate ? (st.targetDate instanceof Date ? st.targetDate.toISOString().slice(0, 10) : String(st.targetDate).slice(0, 10)) : null,
    goalId: st.goalId ?? null,
    goal: st.goal ?? null,
    createdAt: st.createdAt.toISOString(),
    updatedAt: st.updatedAt.toISOString(),
  };
}

export class FinancesService {
  // ==========================================
  // Categories (FR-FIN-004)
  // ==========================================

  static async listCategories(userId: string): Promise<FinanceCategoryDto[]> {
    const categories = await db.financeCategory.findMany({
      where: { userId },
      orderBy: [{ parentCategoryId: 'asc' }, { name: 'asc' }],
    });
    return categories.map(serializeCategory);
  }

  static async getCategory(userId: string, id: string): Promise<FinanceCategoryDto> {
    const category = await db.financeCategory.findFirst({
      where: { id, userId },
    });
    if (!category) {
      throw ServiceError.notFound('Category not found');
    }
    return serializeCategory(category);
  }

  static async createCategory(userId: string, input: CreateCategoryInput): Promise<FinanceCategoryDto> {
    if (input.parentCategoryId) {
      const parent = await db.financeCategory.findFirst({
        where: { id: input.parentCategoryId, userId },
      });
      if (!parent) {
        throw ServiceError.badRequest('Parent category not found or belongs to another user', [
          { field: 'parentCategoryId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_CATEGORY_NOT_FOUND' },
        ]);
      }
    }

    const created = await db.financeCategory.create({
      data: {
        userId,
        name: input.name,
        type: input.type,
        parentCategoryId: input.parentCategoryId ?? null,
        icon: input.icon ?? null,
        color: input.color ?? null,
      },
    });

    return serializeCategory(created);
  }

  static async updateCategory(userId: string, id: string, input: UpdateCategoryInput): Promise<FinanceCategoryDto> {
    const existing = await db.financeCategory.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Category not found');
    }

    if (input.parentCategoryId !== undefined && input.parentCategoryId !== null) {
      if (input.parentCategoryId === id) {
        throw ServiceError.badRequest('Category cannot be its own parent', [
          { field: 'parentCategoryId', code: 'SELF_PARENT', messageKey: 'VALIDATION_SELF_PARENT' },
        ]);
      }
      const parent = await db.financeCategory.findFirst({
        where: { id: input.parentCategoryId, userId },
      });
      if (!parent) {
        throw ServiceError.badRequest('Parent category not found or belongs to another user', [
          { field: 'parentCategoryId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_CATEGORY_NOT_FOUND' },
        ]);
      }
    }

    if (input.parentCategoryId) {
      if (input.parentCategoryId === id) {
        throw ServiceError.badRequest('A category cannot be its own parent', [
          { field: 'parentCategoryId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_CATEGORY_NOT_FOUND' },
        ]);
      }
      // Walk ancestors of the proposed parent; reaching `id` means a cycle.
      let cursor: string | null = input.parentCategoryId;
      for (let depth = 0; cursor && depth < 50; depth++) {
        const node: { parentCategoryId: string | null } | null = await db.financeCategory.findFirst({
          where: { id: cursor, userId }, select: { parentCategoryId: true },
        });
        if (!node) break;
        if (node.parentCategoryId === id) {
          throw ServiceError.badRequest('Category parent would create a cycle', [
            { field: 'parentCategoryId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_CATEGORY_NOT_FOUND' },
          ]);
        }
        cursor = node.parentCategoryId;
      }
    }

    const updated = await db.financeCategory.update({
      where: { id },
      data: {
        name: input.name ?? existing.name,
        parentCategoryId: input.parentCategoryId !== undefined ? input.parentCategoryId : existing.parentCategoryId,
        icon: input.icon !== undefined ? input.icon : existing.icon,
        color: input.color !== undefined ? input.color : existing.color,
      },
    });

    return serializeCategory(updated);
  }

  static async deleteCategory(userId: string, id: string): Promise<void> {
    const existing = await db.financeCategory.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Category not found');
    }

    // Check transaction and budget references to prevent relational integrity errors
    const [txCount, budgetCount] = await Promise.all([
      db.transaction.count({ where: { categoryId: id, userId } }),
      db.budget.count({ where: { categoryId: id, userId } }),
    ]);

    if (txCount > 0) {
      throw ServiceError.conflict('Cannot delete category with associated transactions. Reassign or delete transactions first.');
    }
    if (budgetCount > 0) {
      throw ServiceError.conflict('Cannot delete category with associated budgets. Delete budgets first.');
    }

    await db.financeCategory.delete({ where: { id } });
  }

  // ==========================================
  // Transactions (FR-FIN-001, FR-FIN-002, FR-FIN-003, FR-FIN-011)
  // ==========================================

  static async listTransactions(
    userId: string,
    filter?: TransactionQueryFilter
  ): Promise<{ items: TransactionDto[]; total: number; page: number; limit: number; hasMore: boolean }> {
    const { page, limit, skip, take } = parsePagination(filter);

    const where: Prisma.TransactionWhereInput = {
      userId,
      ...(filter?.currency ? { currency: filter.currency } : {}),
      ...(filter?.type ? { type: filter.type } : {}),
      ...(filter?.categoryId ? { categoryId: filter.categoryId } : {}),
      ...(filter?.projectId ? { projectId: filter.projectId } : {}),
      ...(filter?.startDate || filter?.endDate
        ? {
            date: {
              ...(filter.startDate ? { gte: new Date(filter.startDate) } : {}),
              ...(filter.endDate ? { lte: new Date(filter.endDate) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.transaction.findMany({
        where,
        include: { project: { select: { id: true, name: true } } },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip,
        take,
      }),
      db.transaction.count({ where }),
    ]);

    return {
      items: items.map(serializeTransaction),
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  static async getTransaction(userId: string, id: string): Promise<TransactionDto> {
    const tx = await db.transaction.findFirst({ where: { id, userId }, include: { project: { select: { id: true, name: true } } } });
    if (!tx) {
      throw ServiceError.notFound('Transaction not found');
    }
    return serializeTransaction(tx);
  }

  static async createTransaction(userId: string, input: CreateTransactionInput): Promise<TransactionDto> {
    // Cross-user relationship validation: category must belong to this user
    const category = await db.financeCategory.findFirst({
      where: { id: input.categoryId, userId },
    });
    if (!category) {
      throw ServiceError.badRequest('Category not found or belongs to another user', [
        { field: 'categoryId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_CATEGORY_NOT_FOUND' },
      ]);
    }

    if (category.type !== input.type) {
      throw ServiceError.badRequest('Category type does not match transaction type', [
        { field: 'categoryId', code: 'VALIDATION_CATEGORY_TYPE_MISMATCH', messageKey: 'VALIDATION_CATEGORY_TYPE_MISMATCH' },
      ]);
    }
    await assertOwnedLink(userId, 'project', input.projectId);

    // Exact decimal representation
    const amountDecimal = new Prisma.Decimal(input.amount);

    const tx = await db.transaction.create({
      data: {
        userId,
        date: new Date(input.date),
        amount: amountDecimal,
        currency: input.currency,
        type: input.type,
        categoryId: input.categoryId,
        projectId: input.projectId ?? null,
        accountId: input.accountId ?? null,
        paymentMethod: input.paymentMethod ?? null,
        description: input.description ?? null,
      },
      include: { project: { select: { id: true, name: true } } },
    });

    return serializeTransaction(tx);
  }

  static async updateTransaction(userId: string, id: string, input: UpdateTransactionInput): Promise<TransactionDto> {
    const existing = await db.transaction.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Transaction not found');
    }

    if (input.categoryId && input.categoryId !== existing.categoryId) {
      const category = await db.financeCategory.findFirst({
        where: { id: input.categoryId, userId },
      });
      if (!category) {
        throw ServiceError.badRequest('Category not found or belongs to another user', [
          { field: 'categoryId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_CATEGORY_NOT_FOUND' },
        ]);
      }
    }

    if (input.projectId && input.projectId !== existing.projectId) await assertOwnedLink(userId, 'project', input.projectId);
    {
      const effectiveCategoryId = input.categoryId ?? existing.categoryId;
      const effectiveType = input.type ?? existing.type;
      const cat = await db.financeCategory.findFirst({ where: { id: effectiveCategoryId, userId }, select: { type: true } });
      if (cat && cat.type !== effectiveType) {
        throw ServiceError.badRequest('Category type does not match transaction type', [
          { field: 'categoryId', code: 'VALIDATION_CATEGORY_TYPE_MISMATCH', messageKey: 'VALIDATION_CATEGORY_TYPE_MISMATCH' },
        ]);
      }
    }

    const updated = await db.transaction.update({
      where: { id },
      data: {
        date: input.date ? new Date(input.date) : existing.date,
        amount: input.amount ? new Prisma.Decimal(input.amount) : existing.amount,
        currency: input.currency ?? existing.currency,
        type: input.type ?? existing.type,
        categoryId: input.categoryId ?? existing.categoryId,
        projectId: input.projectId !== undefined ? input.projectId : existing.projectId,
        accountId: input.accountId !== undefined ? input.accountId : existing.accountId,
        paymentMethod: input.paymentMethod !== undefined ? input.paymentMethod : existing.paymentMethod,
        description: input.description !== undefined ? input.description : existing.description,
      },
      include: { project: { select: { id: true, name: true } } },
    });

    return serializeTransaction(updated);
  }

  static async deleteTransaction(userId: string, id: string): Promise<void> {
    const existing = await db.transaction.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Transaction not found');
    }
    await db.transaction.delete({ where: { id } });
  }

  // ==========================================
  // Budgets (FR-FIN-005, FR-FIN-006, FR-FIN-011)
  // ==========================================

  static async listBudgets(
    userId: string,
    month: string,
    currency?: SupportedCurrency
  ): Promise<Array<BudgetDto & { spentAmount: string; spentPercentage: number; isWarning: boolean; isCritical: boolean }>> {
    const budgets = await db.budget.findMany({
      where: {
        userId,
        month,
        ...(currency ? { currency } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });

    // Month boundary for expense aggregation
    const [yearStr, monthStr] = month.split('-');
    const year = Number(yearStr);
    const monthIndex = Number(monthStr) - 1;
    const startDate = new Date(Date.UTC(year, monthIndex, 1));
    const endDate = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));

    // Aggregate category expenses strictly per currency
    const results = await Promise.all(
      budgets.map(async (b) => {
        const expenses = await db.transaction.findMany({
          where: {
            userId,
            categoryId: b.categoryId,
            currency: b.currency,
            type: 'EXPENSE',
            date: { gte: startDate, lte: endDate },
          },
          select: { amount: true },
        });

        let spentCents = 0n;
        for (const exp of expenses) {
          spentCents += parseToCents(exp.amount.toFixed(2));
        }

        const budgetCents = parseToCents(b.amount.toFixed(2));
        const spentAmount = formatCentsToDecimal(spentCents);
        const spentPercentage = budgetCents > 0n ? Number((spentCents * 100n) / budgetCents) : 0;

        return {
          ...serializeBudget(b),
          spentAmount,
          spentPercentage,
          isWarning: spentPercentage >= b.warningThreshold && spentPercentage < b.criticalThreshold,
          isCritical: spentPercentage >= b.criticalThreshold,
        };
      })
    );

    return results;
  }

  static async setBudget(userId: string, input: SetBudgetInput): Promise<BudgetDto> {
    const category = await db.financeCategory.findFirst({
      where: { id: input.categoryId, userId },
    });
    if (!category) {
      throw ServiceError.badRequest('Category not found or belongs to another user', [
        { field: 'categoryId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_CATEGORY_NOT_FOUND' },
      ]);
    }

    if (category.type !== 'EXPENSE') {
      throw ServiceError.badRequest('Budgets require an expense category', [
        { field: 'categoryId', code: 'VALIDATION_CATEGORY_TYPE_MISMATCH', messageKey: 'VALIDATION_CATEGORY_TYPE_MISMATCH' },
      ]);
    }

    const budget = await db.budget.upsert({
      where: {
        userId_categoryId_month_currency: {
          userId,
          categoryId: input.categoryId,
          month: input.month,
          currency: input.currency,
        },
      },
      update: {
        amount: new Prisma.Decimal(input.amount),
        warningThreshold: input.warningThreshold ?? 80,
        criticalThreshold: input.criticalThreshold ?? 100,
      },
      create: {
        userId,
        categoryId: input.categoryId,
        month: input.month,
        currency: input.currency,
        amount: new Prisma.Decimal(input.amount),
        warningThreshold: input.warningThreshold ?? 80,
        criticalThreshold: input.criticalThreshold ?? 100,
      },
    });

    return serializeBudget(budget);
  }

  static async deleteBudget(userId: string, id: string): Promise<void> {
    const existing = await db.budget.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Budget not found');
    }
    await db.budget.delete({ where: { id } });
  }

  // ==========================================
  // Savings Targets (FR-FIN-007, FR-FIN-011)
  // ==========================================

  static async listSavingsTargets(
    userId: string,
    currency?: SupportedCurrency,
    goalId?: string
  ): Promise<Array<SavingsTargetDto & { progressPercentage: number }>> {
    const targets = await db.savingsTarget.findMany({
      where: {
        userId,
        ...(currency ? { currency } : {}),
        ...(goalId ? { goalId } : {}),
      },
      include: { goal: { select: { id: true, title: true } } },
      orderBy: { createdAt: 'asc' },
    });

    return targets.map((t) => {
      const targetCents = parseToCents(t.targetAmount.toFixed(2));
      const currentCents = parseToCents(t.currentAmount.toFixed(2));
      const progressPercentage =
        targetCents > 0n ? Math.min(100, Math.max(0, Number((currentCents * 100n) / targetCents))) : 0;

      return {
        ...serializeSavingsTarget(t),
        progressPercentage,
      };
    });
  }

  static async getSavingsTarget(userId: string, id: string): Promise<SavingsTargetDto & { progressPercentage: number }> {
    const t = await db.savingsTarget.findFirst({ where: { id, userId }, include: { goal: { select: { id: true, title: true } } } });
    if (!t) {
      throw ServiceError.notFound('Savings target not found');
    }
    const targetCents = parseToCents(t.targetAmount.toFixed(2));
    const currentCents = parseToCents(t.currentAmount.toFixed(2));
    const progressPercentage =
      targetCents > 0n ? Math.min(100, Math.max(0, Number((currentCents * 100n) / targetCents))) : 0;

    return {
      ...serializeSavingsTarget(t),
      progressPercentage,
    };
  }

  static async createSavingsTarget(userId: string, input: CreateSavingsTargetInput): Promise<SavingsTargetDto> {
    await assertOwnedLink(userId, 'goal', input.goalId);
    const target = await db.savingsTarget.create({
      data: {
        userId,
        title: input.title,
        currency: input.currency,
        targetAmount: new Prisma.Decimal(input.targetAmount),
        currentAmount: input.currentAmount ? new Prisma.Decimal(input.currentAmount) : new Prisma.Decimal('0.00'),
        targetDate: input.targetDate ? new Date(input.targetDate) : null,
        goalId: input.goalId ?? null,
      },
      include: { goal: { select: { id: true, title: true } } },
    });

    return serializeSavingsTarget(target);
  }

  static async updateSavingsTarget(
    userId: string,
    id: string,
    input: UpdateSavingsTargetInput
  ): Promise<SavingsTargetDto> {
    const existing = await db.savingsTarget.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Savings target not found');
    }

    if (input.goalId && input.goalId !== existing.goalId) await assertOwnedLink(userId, 'goal', input.goalId);

    const updated = await db.savingsTarget.update({
      where: { id },
      data: {
        title: input.title ?? existing.title,
        targetAmount: input.targetAmount ? new Prisma.Decimal(input.targetAmount) : existing.targetAmount,
        currentAmount: input.currentAmount ? new Prisma.Decimal(input.currentAmount) : existing.currentAmount,
        targetDate: input.targetDate !== undefined ? (input.targetDate ? new Date(input.targetDate) : null) : existing.targetDate,
        goalId: input.goalId !== undefined ? input.goalId : existing.goalId,
      },
      include: { goal: { select: { id: true, title: true } } },
    });

    return serializeSavingsTarget(updated);
  }

  static async deleteSavingsTarget(userId: string, id: string): Promise<void> {
    const existing = await db.savingsTarget.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Savings target not found');
    }
    await db.savingsTarget.delete({ where: { id } });
  }

  // ==========================================
  // Monthly Cash Flow (FR-FIN-008, FR-FIN-011)
  // ==========================================

  static async getMonthlyCashFlow(
    userId: string,
    month: string,
    currency: SupportedCurrency
  ): Promise<MonthlyCashFlowSummaryDto> {
    const [yearStr, monthStr] = month.split('-');
    const year = Number(yearStr);
    const monthIndex = Number(monthStr) - 1;
    const startDate = new Date(Date.UTC(year, monthIndex, 1));
    const endDate = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));

    const transactions = await db.transaction.findMany({
      where: {
        userId,
        currency,
        date: { gte: startDate, lte: endDate },
      },
      select: { amount: true, type: true },
    });

    let incomeCents = 0n;
    let expenseCents = 0n;

    for (const tx of transactions) {
      const cents = parseToCents(tx.amount.toFixed(2));
      if (tx.type === 'INCOME') {
        incomeCents += cents;
      } else if (tx.type === 'EXPENSE') {
        expenseCents += cents;
      }
    }

    const netCents = incomeCents - expenseCents;
    const totalIncome = formatCentsToDecimal(incomeCents);
    const totalExpenses = formatCentsToDecimal(expenseCents);
    const netCashFlow = formatCentsToDecimal(netCents);

    let savingsRatePercentage: number | null = null;
    if (incomeCents > 0n) {
      const rateNumber = Number((netCents * 10000n) / incomeCents) / 100;
      savingsRatePercentage = rateNumber;
    }

    return {
      currency,
      totalIncome,
      totalExpenses,
      netCashFlow,
      savingsRatePercentage,
    };
  }

  // ==========================================
  // CSV Export & Import (FR-FIN-010)
  // ==========================================

  static async exportTransactionsCsv(userId: string, filter?: TransactionQueryFilter): Promise<string> {
    const where: Prisma.TransactionWhereInput = {
      userId,
      ...(filter?.currency ? { currency: filter.currency } : {}),
      ...(filter?.type ? { type: filter.type } : {}),
      ...(filter?.categoryId ? { categoryId: filter.categoryId } : {}),
    };

    const items = await db.transaction.findMany({
      where,
      include: { category: true },
      orderBy: { date: 'desc' },
    });

    const headers = ['Date', 'Type', 'Amount', 'Currency', 'Category', 'PaymentMethod', 'Description'];
    const rows = items.map((tx) => [
      tx.date instanceof Date ? tx.date.toISOString().slice(0, 10) : String(tx.date).slice(0, 10),
      tx.type,
      tx.amount.toFixed(2),
      tx.currency,
      `"${(tx.category?.name ?? '').replace(/"/g, '""')}"`,
      `"${(tx.paymentMethod ?? '').replace(/"/g, '""')}"`,
      `"${(tx.description ?? '').replace(/"/g, '""')}"`,
    ]);

    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  static async importTransactionsCsv(
    userId: string,
    csvContent: string,
    fallbackCurrency: SupportedCurrency = 'USD'
  ): Promise<{ importedCount: number }> {
    const lines = csvContent.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length <= 1) {
      return { importedCount: 0 };
    }

    // Skip header line
    const dataLines = lines.slice(1);
    const existingCategories = await db.financeCategory.findMany({ where: { userId } });
    const categoryMap = new Map(existingCategories.map((c) => [c.name.toLowerCase(), c.id]));

    let defaultCatId = existingCategories[0]?.id;
    if (!defaultCatId) {
      const createdDefault = await db.financeCategory.create({
        data: {
          userId,
          name: 'General',
          type: 'EXPENSE',
        },
      });
      defaultCatId = createdDefault.id;
      categoryMap.set('general', defaultCatId);
    }

    const transactionsToInsert: Prisma.TransactionCreateManyInput[] = [];

    for (const line of dataLines) {
      const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      if (cols.length < 3) continue;

      const dateStr = cols[0] || new Date().toISOString().slice(0, 10);
      const typeStr = cols[1]?.toUpperCase() === 'INCOME' ? 'INCOME' : 'EXPENSE';
      const amountStr = cols[2];
      const currencyStr = (cols[3]?.toUpperCase() as SupportedCurrency) || fallbackCurrency;
      const categoryName = cols[4]?.toLowerCase();
      const paymentMethod = cols[5] || null;
      const description = cols[6] || null;

      // Validate currency strictly
      const currency = ['USD', 'EGP', 'SYP'].includes(currencyStr) ? currencyStr : fallbackCurrency;

      let categoryId = defaultCatId;
      if (categoryName && categoryMap.has(categoryName)) {
        categoryId = categoryMap.get(categoryName)!;
      }

      try {
        const cents = parseToCents(amountStr);
        transactionsToInsert.push({
          userId,
          date: new Date(dateStr),
          amount: new Prisma.Decimal(formatCentsToDecimal(cents < 0n ? -cents : cents)),
          currency,
          type: typeStr,
          categoryId,
          paymentMethod,
          description,
        });
      } catch {
        // Skip invalid rows
      }
    }

    if (transactionsToInsert.length === 0) {
      return { importedCount: 0 };
    }

    await db.transaction.createMany({
      data: transactionsToInsert,
    });

    return { importedCount: transactionsToInsert.length };
  }
}
