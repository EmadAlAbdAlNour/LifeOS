// Life OS — Personal Finances Routes & Cross-User Security Test Suite
// Standards: FR-FIN-001..012, NFR-SEC-003, NFR-VAL-001..003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db, Prisma } from '@lifeos/database';
import { USER_A, createAuthenticatedRequest } from '../helpers/test-auth';
import { GET as getCategories, POST as postCategories } from '../../src/app/api/finances/categories/route';
import { DELETE as deleteCategory } from '../../src/app/api/finances/categories/[id]/route';
import { POST as postTransactions } from '../../src/app/api/finances/transactions/route';
import { GET as getTransaction } from '../../src/app/api/finances/transactions/[id]/route';
import { GET as getBudgets, POST as postBudgets } from '../../src/app/api/finances/budgets/route';
import { GET as getCashFlow } from '../../src/app/api/finances/cash-flow/route';
import { GET as exportCsv } from '../../src/app/api/finances/transactions/export/route';
import { POST as importCsv } from '../../src/app/api/finances/transactions/import/route';

vi.mock('@lifeos/database', () => {
  return {
    Prisma: {
      Decimal: class {
        private val: string;
        constructor(v: any) { this.val = String(v); }
        toFixed(d = 2) { return Number(this.val).toFixed(d); }
        toString() { return this.val; }
      },
    },
    db: {
      financeCategory: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
      },
      transaction: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        createMany: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
      },
      budget: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        upsert: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
      },
      savingsTarget: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    },
  };
});

describe('Personal Finances API & Security (FR-FIN-001..012)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Categories (FR-FIN-004)', () => {
    it('lists categories scoped exclusively to the authenticated user', async () => {
      vi.mocked(db.financeCategory.findMany).mockResolvedValueOnce([
        {
          id: 'cat-1',
          userId: USER_A.id,
          name: 'Food',
          type: 'EXPENSE',
          parentCategoryId: null,
          icon: null,
          color: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        } as any,
      ]);

      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/categories', USER_A);
      const res = await getCategories(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data).toHaveLength(1);
      expect(db.financeCategory.findMany).toHaveBeenCalledWith({
        where: { userId: USER_A.id },
        orderBy: [{ parentCategoryId: 'asc' }, { name: 'asc' }],
      });
    });

    it('creates category with valid same-user parent category', async () => {
      const parentId = 'a1111111-1111-4111-8111-111111111111';
      vi.mocked(db.financeCategory.findFirst).mockResolvedValueOnce({
        id: parentId,
        userId: USER_A.id,
      } as any);

      vi.mocked(db.financeCategory.create).mockResolvedValueOnce({
        id: 'a2222222-2222-4222-8222-222222222222',
        userId: USER_A.id,
        name: 'Groceries',
        type: 'EXPENSE',
        parentCategoryId: parentId,
        icon: null,
        color: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/categories', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          name: 'Groceries',
          type: 'EXPENSE',
          parentCategoryId: parentId,
        }),
      });

      const res = await postCategories(req);
      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.data.name).toBe('Groceries');
    });

    it('CROSS-USER NEGATIVE TEST: rejects creating category with parent belonging to another user', async () => {
      // User A attempts to set parentCategoryId to User B's category
      vi.mocked(db.financeCategory.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/categories', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          name: 'Hacked Subcategory',
          type: 'EXPENSE',
          parentCategoryId: 'b1111111-1111-4111-8111-111111111111',
        }),
      });

      const res = await postCategories(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('VALIDATION_ERROR');
      expect(db.financeCategory.create).not.toHaveBeenCalled();
    });

    it('rejects deleting category when active transactions exist', async () => {
      const catId = 'a1111111-1111-4111-8111-111111111111';
      vi.mocked(db.financeCategory.findFirst).mockResolvedValueOnce({
        id: catId,
        userId: USER_A.id,
      } as any);
      vi.mocked(db.transaction.count).mockResolvedValueOnce(5); // 5 active transactions
      vi.mocked(db.budget.count).mockResolvedValueOnce(0);

      const req = await createAuthenticatedRequest(`https://lifeos.internal/api/finances/categories/${catId}`, USER_A, {
        method: 'DELETE',
      });

      const res = await deleteCategory(req, { params: Promise.resolve({ id: catId }) });
      expect(res.status).toBe(409);
      expect(db.financeCategory.delete).not.toHaveBeenCalled();
    });
  });

  describe('Transactions (FR-FIN-001, FR-FIN-002, FR-FIN-003, FR-FIN-011)', () => {
    const validCatId = 'a1111111-1111-4111-8111-111111111111';
    const userBCatId = 'b1111111-1111-4111-8111-111111111111';

    it('creates transaction with exact decimal precision and supported currency', async () => {
      vi.mocked(db.financeCategory.findFirst).mockResolvedValueOnce({
        id: validCatId,
        userId: USER_A.id,
        type: 'EXPENSE',
      } as any);

      vi.mocked(db.transaction.create).mockResolvedValueOnce({
        id: 'c1111111-1111-4111-8111-111111111111',
        userId: USER_A.id,
        date: new Date('2026-10-29'),
        amount: new Prisma.Decimal('1250.50'),
        currency: 'EGP',
        type: 'EXPENSE',
        categoryId: validCatId,
        accountId: null,
        paymentMethod: 'Cash',
        description: 'Monthly supplies',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/transactions', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          date: '2026-10-29',
          amount: '1250.50',
          currency: 'EGP',
          type: 'EXPENSE',
          categoryId: validCatId,
          paymentMethod: 'Cash',
          description: 'Monthly supplies',
        }),
      });

      const res = await postTransactions(req);
      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.data.amount).toBe('1250.50');
      expect(json.data.currency).toBe('EGP');
    });

    it('CROSS-USER NEGATIVE TEST: rejects creating transaction with category owned by another user', async () => {
      // User A submits User B's categoryId
      vi.mocked(db.financeCategory.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/transactions', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          date: '2026-10-29',
          amount: '50.00',
          currency: 'USD',
          type: 'EXPENSE',
          categoryId: userBCatId,
        }),
      });

      const res = await postTransactions(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(db.transaction.create).not.toHaveBeenCalled();
    });

    it('rejects unsupported currency codes', async () => {
      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/transactions', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          date: '2026-10-29',
          amount: '50.00',
          currency: 'EUR', // EUR is not in ['USD', 'EGP', 'SYP']
          type: 'EXPENSE',
          categoryId: validCatId,
        }),
      });

      const res = await postTransactions(req);
      expect(res.status).toBe(400);
    });

    it('CROSS-USER NEGATIVE TEST: returns 404 when attempting to access another user transaction', async () => {
      vi.mocked(db.transaction.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/transactions/c2222222-2222-4222-8222-222222222222', USER_A);
      const res = await getTransaction(req, { params: Promise.resolve({ id: 'c2222222-2222-4222-8222-222222222222' }) });
      expect(res.status).toBe(404);
    });
  });

  describe('Budgets and Alerts (FR-FIN-005, FR-FIN-006, FR-FIN-011)', () => {
    const validCatId = 'a1111111-1111-4111-8111-111111111111';

    it('sets budget and computes alert thresholds (80% and 100%)', async () => {
      vi.mocked(db.financeCategory.findFirst).mockResolvedValueOnce({
        id: validCatId,
        userId: USER_A.id,
        type: 'EXPENSE',
      } as any);

      vi.mocked(db.budget.upsert).mockResolvedValueOnce({
        id: 'd1111111-1111-4111-8111-111111111111',
        userId: USER_A.id,
        categoryId: validCatId,
        month: '2026-10',
        currency: 'USD',
        amount: new Prisma.Decimal('1000.00'),
        warningThreshold: 80,
        criticalThreshold: 100,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/budgets', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          categoryId: validCatId,
          currency: 'USD',
          month: '2026-10',
          amount: '1000.00',
        }),
      });

      const res = await postBudgets(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.amount).toBe('1000.00');
    });

    it('calculates warning state when expenses reach 85% of budget', async () => {
      vi.mocked(db.budget.findMany).mockResolvedValueOnce([
        {
          id: 'd1111111-1111-4111-8111-111111111111',
          userId: USER_A.id,
          categoryId: validCatId,
          month: '2026-10',
          currency: 'USD',
          amount: new Prisma.Decimal('100.00'),
          warningThreshold: 80,
          criticalThreshold: 100,
          createdAt: new Date(),
          updatedAt: new Date(),
        } as any,
      ]);

      vi.mocked(db.transaction.findMany).mockResolvedValueOnce([
        { amount: new Prisma.Decimal('85.00') } as any,
      ]);

      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/budgets?month=2026-10&currency=USD', USER_A);
      const res = await getBudgets(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data[0].spentAmount).toBe('85.00');
      expect(json.data[0].spentPercentage).toBe(85);
      expect(json.data[0].isWarning).toBe(true);
      expect(json.data[0].isCritical).toBe(false);
    });
  });

  describe('Monthly Cash Flow (FR-FIN-008, FR-FIN-011)', () => {
    it('calculates exact cash flow and savings rate per currency without floating-point error', async () => {
      // Income = 0.10 + 0.20 = 0.30
      // Expense = 0.05
      // Net = 0.25
      vi.mocked(db.transaction.findMany).mockResolvedValueOnce([
        { amount: new Prisma.Decimal('0.10'), type: 'INCOME' } as any,
        { amount: new Prisma.Decimal('0.20'), type: 'INCOME' } as any,
        { amount: new Prisma.Decimal('0.05'), type: 'EXPENSE' } as any,
      ]);

      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/cash-flow?month=2026-10&currency=USD', USER_A);
      const res = await getCashFlow(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.totalIncome).toBe('0.30');
      expect(json.data.totalExpenses).toBe('0.05');
      expect(json.data.netCashFlow).toBe('0.25');
      expect(json.data.savingsRatePercentage).toBeCloseTo(83.33, 1);
    });

    it('requires explicit currency parameter and rejects multi-currency aggregation', async () => {
      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/cash-flow?month=2026-10', USER_A);
      const res = await getCashFlow(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error.message).toContain('Strict currency isolation');
    });
  });

  describe('CSV Export and Import (FR-FIN-010)', () => {
    it('exports transactions in standard CSV format', async () => {
      vi.mocked(db.transaction.findMany).mockResolvedValueOnce([
        {
          date: new Date('2026-10-25'),
          type: 'EXPENSE',
          amount: new Prisma.Decimal('45.50'),
          currency: 'USD',
          category: { name: 'Dining' },
          paymentMethod: 'Card',
          description: 'Lunch meeting',
        } as any,
      ]);

      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/transactions/export', USER_A);
      const res = await exportCsv(req);
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toContain('Date,Type,Amount,Currency,Category,PaymentMethod,Description');
      expect(text).toContain('2026-10-25,EXPENSE,45.50,USD,"Dining","Card","Lunch meeting"');
    });

    it('imports transactions from CSV preserving exact currency and amounts', async () => {
      vi.mocked(db.financeCategory.findMany).mockResolvedValueOnce([
        { id: 'cat-dining', name: 'Dining' } as any,
      ]);
      vi.mocked(db.transaction.createMany).mockResolvedValueOnce({ count: 2 });

      const csvData = [
        'Date,Type,Amount,Currency,Category,PaymentMethod,Description',
        '2026-10-20,EXPENSE,15.00,USD,Dining,Cash,Snack',
        '2026-10-21,EXPENSE,25.50,SYP,Dining,Cash,Dinner',
      ].join('\n');

      const req = await createAuthenticatedRequest('https://lifeos.internal/api/finances/transactions/import', USER_A, {
        method: 'POST',
        body: JSON.stringify({ csv: csvData, currency: 'USD' }),
      });

      const res = await importCsv(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.importedCount).toBe(2);
      expect(db.transaction.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({ currency: 'USD', categoryId: 'cat-dining' }),
          expect.objectContaining({ currency: 'SYP', categoryId: 'cat-dining' }),
        ]),
      });
    });
  });
});
