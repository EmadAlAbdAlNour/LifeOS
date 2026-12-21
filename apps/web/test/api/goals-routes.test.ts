// Life OS — Goals Routes & Progress Engine & Cross-User Security Test Suite
// Standards: FR-GOAL-001..007, NFR-SEC-003, NFR-VAL-001..003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db, Prisma } from '@lifeos/database';
import { USER_A, USER_B, createAuthenticatedRequest } from '../helpers/test-auth';
import { GET as getGoals, POST as postGoals } from '../../src/app/api/goals/route';
import { GET as getGoal, DELETE as deleteGoal } from '../../src/app/api/goals/[id]/route';
import { POST as postMilestone } from '../../src/app/api/goals/[id]/milestones/route';

vi.mock('@lifeos/database', () => {
  return {
    Prisma: {
      Decimal: class {
        private val: string;
        constructor(v: any) { this.val = String(v); }
        toNumber() { return Number(this.val); }
        toString() { return this.val; }
        valueOf() { return Number(this.val); }
      },
    },
    db: {
      goal: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
      },
      goalMilestone: {
        create: vi.fn(),
      },
      note: {
        updateMany: vi.fn(),
      },
    },
  };
});

describe('Goals API Routes & Progress Engine', () => {
  const goalId = 'c3333333-3333-4333-8333-333333333333';
  const taskId1 = 'a1111111-1111-4111-8111-111111111111';
  const taskId2 = 'a2222222-2222-4222-8222-222222222222';

  const mockDbNumericGoal = {
    id: goalId,
    userId: USER_A.id,
    title: 'Run Marathon',
    description: 'Complete 42km',
    category: 'FITNESS',
    targetDate: new Date('2026-12-31T00:00:00.000Z'),
    metricType: 'NUMERIC',
    initialValue: new Prisma.Decimal(10),
    currentValue: new Prisma.Decimal(26),
    targetValue: new Prisma.Decimal(42),
    unit: 'km',
    status: 'ACTIVE',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-10-29T00:00:00.000Z'),
    milestones: [],
    tasks: [],
    projects: [],
  };

  const mockDbTaskAggregateGoal = {
    id: goalId,
    userId: USER_A.id,
    title: 'Launch Life OS System',
    description: 'Deliver core backend',
    category: 'CAREER',
    targetDate: new Date('2026-12-31T00:00:00.000Z'),
    metricType: 'TASK_AGGREGATE',
    initialValue: null,
    currentValue: null,
    targetValue: null,
    unit: null,
    status: 'ACTIVE',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-10-29T00:00:00.000Z'),
    milestones: [],
    // Direct tasks: task 1 (DONE)
    tasks: [{ id: taskId1, status: 'DONE' }],
    // Project tasks: task 1 (DONE - duplicate), task 2 (TODO)
    projects: [
      {
        id: 'p1',
        tasks: [
          { id: taskId1, status: 'DONE' },
          { id: taskId2, status: 'TODO' },
        ],
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/goals & Progress Calculations', () => {
    it('calculates exact numeric progress: ((26 - 10) / (42 - 10)) * 100 = 50%', async () => {
      vi.mocked(db.goal.findMany).mockResolvedValueOnce([mockDbNumericGoal as any]);
      vi.mocked(db.goal.count).mockResolvedValueOnce(1);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/goals', USER_A);
      const res = await getGoals(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data[0].id).toBe(goalId);
      expect(json.data[0].progressPercentage).toBe(50);
      expect(json.data[0].velocityStatus).toBeDefined();
    });

    it('reports no measurement for a goal with no target and no linked work', async () => {
      // The same rule the screen prints as «—»: no figure, and no verdict about
      // progress, because nothing was ever measured.
      vi.mocked(db.goal.findMany).mockResolvedValueOnce([
        {
          ...mockDbNumericGoal,
          targetValue: null,
          initialValue: null,
          currentValue: null,
          tasks: [],
          projects: [],
          milestones: [],
        } as any,
      ]);
      vi.mocked(db.goal.count).mockResolvedValueOnce(1);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/goals', USER_A);
      const res = await getGoals(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.data[0].measurable).toBe(false);
      expect(json.data[0].velocityStatus).toBeUndefined();
    });

    it('deduplicates tasks in TASK_AGGREGATE goal: 1 done / 2 unique = 50%', async () => {
      vi.mocked(db.goal.findFirst).mockResolvedValueOnce(mockDbTaskAggregateGoal as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/goals/${goalId}`, USER_A);
      const res = await getGoal(req, { params: Promise.resolve({ id: goalId }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      // 2 unique tasks (taskId1 DONE, taskId2 TODO) => 50%
      expect(json.data.progressPercentage).toBe(50);
    });

    it('returns 404 for goal belonging to another user', async () => {
      vi.mocked(db.goal.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/goals/${goalId}`, USER_B);
      const res = await getGoal(req, { params: Promise.resolve({ id: goalId }) });
      const json = await res.json();

      expect(res.status).toBe(404);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/goals', () => {
    it('creates goal and validates targetValue != initialValue for NUMERIC goal', async () => {
      vi.mocked(db.goal.create).mockResolvedValueOnce(mockDbNumericGoal as any);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/goals', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Run Marathon',
          metricType: 'NUMERIC',
          initialValue: 10,
          currentValue: 10,
          targetValue: 42,
          unit: 'km',
        }),
      });

      const res = await postGoals(req);
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.success).toBe(true);
      expect(json.data.title).toBe('Run Marathon');
    });

    it('rejects NUMERIC goal creation when targetValue equals initialValue', async () => {
      const req = await createAuthenticatedRequest('http://localhost:3000/api/goals', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Invalid Goal',
          metricType: 'NUMERIC',
          initialValue: 50,
          targetValue: 50, // equal to initial
        }),
      });

      const res = await postGoals(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error.details?.[0].messageKey).toBe('VALIDATION_TARGET_CANNOT_EQUAL_INITIAL');
    });
  });

  describe('DELETE /api/goals/[id] non-destructive note detachment', () => {
    it('detaches notes before deleting goal', async () => {
      vi.mocked(db.goal.findFirst).mockResolvedValueOnce(mockDbNumericGoal as any);
      vi.mocked(db.note.updateMany).mockResolvedValueOnce({ count: 1 } as any);
      vi.mocked(db.goal.delete).mockResolvedValueOnce(mockDbNumericGoal as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/goals/${goalId}`, USER_A, {
        method: 'DELETE',
      });

      const res = await deleteGoal(req, { params: Promise.resolve({ id: goalId }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(db.note.updateMany).toHaveBeenCalledWith({
        where: { goalId, userId: USER_A.id },
        data: expect.objectContaining({
          detachedParentTitle: 'Run Marathon',
          detachedParentType: 'GOAL',
          goalId: null,
        }),
      });
      expect(db.goal.delete).toHaveBeenCalledWith({ where: { id: goalId } });
    });
  });

  describe('POST /api/goals/[id]/milestones', () => {
    it('creates milestone under goal', async () => {
      vi.mocked(db.goal.findFirst).mockResolvedValueOnce(mockDbNumericGoal as any);
      vi.mocked(db.goalMilestone.create).mockResolvedValueOnce({
        id: 'gm-1',
        goalId,
        title: 'Half Marathon 21km',
        targetDate: null,
        targetValue: new Prisma.Decimal(21),
        isCompleted: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/goals/${goalId}/milestones`, USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Half Marathon 21km',
          targetValue: 21,
        }),
      });

      const res = await postMilestone(req, { params: Promise.resolve({ id: goalId }) });
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.success).toBe(true);
      expect(json.data.title).toBe('Half Marathon 21km');
    });
  });
});
