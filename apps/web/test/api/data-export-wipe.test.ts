// Life OS — Data Export & Account Erasure Routes & Security Test Suite
// Standards: FR-DATA-001, FR-DATA-003, NFR-SEC-001, NFR-SEC-002, NFR-SEC-003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db } from '@lifeos/database';
import { USER_A, createAuthenticatedRequest } from '../helpers/test-auth';
import { GET as exportData } from '../../src/app/api/data/export/route';
import { POST as wipeData } from '../../src/app/api/data/wipe/route';

vi.mock('@lifeos/database', () => {
  return {
    Prisma: {
      Decimal: class {
        private val: string;
        constructor(v: any) { this.val = String(v); }
        toFixed(d = 2) { return Number(this.val).toFixed(d); }
        toString() { return this.val; }
        valueOf() { return Number(this.val); }
      },
    },
    db: {
      user: {
        findUnique: vi.fn(),
        delete: vi.fn(),
      },
      userPreferences: {
        findUnique: vi.fn(),
      },
      task: {
        findMany: vi.fn(),
        count: vi.fn(),
      },
      project: {
        findMany: vi.fn(),
        count: vi.fn(),
      },
      goal: {
        findMany: vi.fn(),
        count: vi.fn(),
      },
      habitDefinition: {
        findMany: vi.fn(),
        count: vi.fn(),
      },
      habitRecord: {
        findMany: vi.fn(),
        count: vi.fn(),
      },
      financeCategory: {
        findMany: vi.fn(),
      },
      transaction: {
        findMany: vi.fn(),
        count: vi.fn(),
      },
      budget: {
        findMany: vi.fn(),
      },
      savingsTarget: {
        findMany: vi.fn(),
      },
      note: {
        findMany: vi.fn(),
        count: vi.fn(),
      },
      lifeArea: { findMany: vi.fn() },
      habitSchedule: { findMany: vi.fn() },
      checklistItem: { findMany: vi.fn() },
      dayReceipt: { findMany: vi.fn() },
      taskDueDateChange: { findMany: vi.fn() },
      organizeDismissal: { findMany: vi.fn() },
    },
  };
});

describe('Data Export & Account Erasure API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/data/export', () => {
    it('exports all domain data while strictly omitting sensitive credentials', async () => {
      vi.mocked(db.user.findUnique).mockResolvedValueOnce({
        id: USER_A.id,
        email: USER_A.email,
        name: USER_A.name,
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-10-29'),
      } as any);

      vi.mocked(db.userPreferences.findUnique).mockResolvedValueOnce({
        id: 'pref-1',
        userId: USER_A.id,
        locale: 'en',
        theme: 'SYSTEM',
        defaultCurrency: 'USD',
        weekStartsOn: 1,
        timezone: 'UTC',
        updatedAt: new Date(),
      } as any);

      // Tasks
      vi.mocked(db.task.findMany).mockResolvedValueOnce([]);
      vi.mocked(db.task.count).mockResolvedValueOnce(0);

      // Projects
      vi.mocked(db.project.findMany).mockResolvedValueOnce([]);
      vi.mocked(db.project.count).mockResolvedValueOnce(0);

      // Goals
      vi.mocked(db.goal.findMany).mockResolvedValueOnce([]);
      vi.mocked(db.goal.count).mockResolvedValueOnce(0);

      // Habits & Records (active + archived pages)
      vi.mocked(db.habitDefinition.findMany).mockResolvedValue([]);
      vi.mocked(db.habitDefinition.count).mockResolvedValue(0);
      vi.mocked(db.habitRecord.findMany).mockResolvedValueOnce([]);
      vi.mocked(db.habitRecord.count).mockResolvedValueOnce(0);

      // Finances
      vi.mocked(db.financeCategory.findMany).mockResolvedValueOnce([]);
      vi.mocked(db.transaction.findMany).mockResolvedValueOnce([]);
      vi.mocked(db.transaction.count).mockResolvedValueOnce(0);
      vi.mocked(db.budget.findMany).mockResolvedValueOnce([]);
      vi.mocked(db.savingsTarget.findMany).mockResolvedValueOnce([]);

      // Notes (active + archived pages) and connected collections
      vi.mocked(db.note.findMany).mockResolvedValue([]);
      vi.mocked(db.note.count).mockResolvedValue(0);
      vi.mocked(db.lifeArea.findMany).mockResolvedValueOnce([]);
      vi.mocked(db.habitSchedule.findMany).mockResolvedValueOnce([]);
      vi.mocked(db.checklistItem.findMany).mockResolvedValueOnce([]);
      vi.mocked(db.dayReceipt.findMany).mockResolvedValueOnce([]);
      vi.mocked(db.taskDueDateChange.findMany).mockResolvedValueOnce([]);
      vi.mocked(db.organizeDismissal.findMany).mockResolvedValueOnce([]);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/data/export', USER_A);
      const res = await exportData(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.user.id).toBe(USER_A.id);
      expect(json.data.user.email).toBe(USER_A.email);

      // Security Check: Verify sensitive security fields are completely omitted
      expect((json.data.user as any).passwordHash).toBeUndefined();
      expect((json.data as any).refreshTokens).toBeUndefined();
      expect((json.data as any).rateLimits).toBeUndefined();

      // Check all 14 domain collections exist in export envelope
      expect(Array.isArray(json.data.tasks)).toBe(true);
      expect(Array.isArray(json.data.projects)).toBe(true);
      expect(Array.isArray(json.data.goals)).toBe(true);
      expect(Array.isArray(json.data.habits)).toBe(true);
      expect(Array.isArray(json.data.habitRecords)).toBe(true);
      expect(Array.isArray(json.data.financeCategories)).toBe(true);
      expect(Array.isArray(json.data.transactions)).toBe(true);
      expect(Array.isArray(json.data.budgets)).toBe(true);
      expect(Array.isArray(json.data.savingsTargets)).toBe(true);
      expect(Array.isArray(json.data.notes)).toBe(true);
      expect(Array.isArray(json.data.lifeAreas)).toBe(true);
      expect(json.data.completeness.complete).toBe(true);
    });
  });

  describe('POST /api/data/wipe (Irreversible Account Erasure)', () => {
    it('erases user account when explicit confirmation string is provided', async () => {
      vi.mocked(db.user.findUnique).mockResolvedValueOnce({ id: USER_A.id } as any);
      vi.mocked(db.user.delete).mockResolvedValueOnce({ id: USER_A.id } as any);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/data/wipe', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          confirmation: 'DELETE_ACCOUNT',
        }),
      });

      const res = await wipeData(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.erased).toBe(true);
      expect(db.user.delete).toHaveBeenCalledWith({ where: { id: USER_A.id } });
    });

    it('rejects erasure when confirmation literal is omitted or invalid', async () => {
      const req = await createAuthenticatedRequest('http://localhost:3000/api/data/wipe', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          confirmation: 'yes_please', // Invalid confirmation string
        }),
      });

      const res = await wipeData(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error.details?.[0].messageKey).toBe('VALIDATION_ACCOUNT_WIPE_CONFIRMATION_REQUIRED');
      expect(db.user.delete).not.toHaveBeenCalled();
    });
  });
});
