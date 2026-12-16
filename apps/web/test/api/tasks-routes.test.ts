// Life OS — Task Routes & Recurrence & Cross-User Security Test Suite
// Standards: FR-TASK-001..008, NFR-SEC-003, NFR-VAL-001..003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db } from '@lifeos/database';
import { USER_A, USER_B, createAuthenticatedRequest } from '../helpers/test-auth';
import { GET as getTasks, POST as postTasks } from '../../src/app/api/tasks/route';
import { GET as getTask, DELETE as deleteTask } from '../../src/app/api/tasks/[id]/route';
import { POST as completeTask } from '../../src/app/api/tasks/[id]/complete/route';
import { PATCH as patchTask } from '../../src/app/api/tasks/[id]/route';
import { PATCH as patchChecklistItem } from '../../src/app/api/tasks/[id]/checklist/[itemId]/route';

vi.mock('@lifeos/database', () => {
  return {
    Prisma: {
      JsonNull: null,
    },
    db: {
      task: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findUniqueOrThrow: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
      },
      checklistItem: {
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn(),
      },
      $transaction: vi.fn(),
      project: {
        findFirst: vi.fn(),
      },
      goal: {
        findFirst: vi.fn(),
      },
      note: {
        updateMany: vi.fn(),
      },
    },
  };
});

describe('Tasks API Routes & Cross-User Security', () => {
  const taskId = 'a1111111-1111-4111-8111-111111111111';
  const projectId = 'b2222222-2222-4222-8222-222222222222';
  const goalId = 'c3333333-3333-4333-8333-333333333333';
  const parentTaskId = 'd4444444-4444-4444-8444-444444444444';

  const checklistItemId = 'a9999999-9999-4999-8999-999999999999';

  const mockDbTask = {
    id: taskId,
    userId: USER_A.id,
    title: 'Complete Phase 5',
    description: 'Implement all 9 milestones',
    priority: 'P1_URGENT',
    status: 'TODO',
    dueDate: new Date('2026-10-30T00:00:00.000Z'),
    dueTime: '17:00',
    timezone: 'UTC',
    projectId: null,
    goalId: null,
    parentTaskId: null,
    recurrenceRule: null,
    isPinnedForToday: true,
    completedAt: null,
    createdAt: new Date('2026-10-29T00:00:00.000Z'),
    updatedAt: new Date('2026-10-29T00:00:00.000Z'),
    checklist: [
      { id: checklistItemId, title: 'Verify tests', isCompleted: false, order: 0 },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // updateTask reconciles checklist rows inside a transaction.
    vi.mocked(db.$transaction).mockImplementation(((
      cb: (client: unknown) => Promise<unknown>
    ) => cb(db)) as never);
  });

  describe('Checklist persistence (FR-TASK-004)', () => {
    it('persists a ticked subtask on PATCH /api/tasks/[id]', async () => {
      vi.mocked(db.task.findFirst).mockResolvedValueOnce(mockDbTask as never);
      vi.mocked(db.task.update).mockResolvedValueOnce(mockDbTask as never);
      vi.mocked(db.task.findUniqueOrThrow).mockResolvedValueOnce({
        ...mockDbTask,
        checklist: [{ id: checklistItemId, title: 'Verify tests', isCompleted: true, order: 0 }],
      } as never);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/tasks/${taskId}`, USER_A, {
        method: 'PATCH',
        body: JSON.stringify({
          checklist: [{ id: checklistItemId, title: 'Verify tests', isCompleted: true, order: 0 }],
        }),
      });
      const res = await patchTask(req, { params: Promise.resolve({ id: taskId }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(vi.mocked(db.checklistItem.update)).toHaveBeenCalledTimes(1);
      const updateArgs = vi.mocked(db.checklistItem.update).mock.calls[0][0] as {
        where: { id: string };
        data: { isCompleted: boolean };
      };
      expect(updateArgs.where.id).toBe(checklistItemId);
      expect(updateArgs.data.isCompleted).toBe(true);
      expect(json.data.checklist[0].isCompleted).toBe(true);
    });

    it('creates new subtasks and drops removed ones on save', async () => {
      vi.mocked(db.task.findFirst).mockResolvedValueOnce(mockDbTask as never);
      vi.mocked(db.task.update).mockResolvedValueOnce(mockDbTask as never);
      vi.mocked(db.checklistItem.create).mockResolvedValueOnce({ id: 'item-2' } as never);
      vi.mocked(db.task.findUniqueOrThrow).mockResolvedValueOnce({
        ...mockDbTask,
        checklist: [{ id: 'item-2', title: 'Ship it', isCompleted: false, order: 0 }],
      } as never);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/tasks/${taskId}`, USER_A, {
        method: 'PATCH',
        body: JSON.stringify({ checklist: [{ title: 'Ship it', isCompleted: false }] }),
      });
      const res = await patchTask(req, { params: Promise.resolve({ id: taskId }) });

      expect(res.status).toBe(200);
      expect(vi.mocked(db.checklistItem.create)).toHaveBeenCalledTimes(1);
      // The old item-1 was not in the payload, so it is deleted.
      const deleteArgs = vi.mocked(db.checklistItem.deleteMany).mock.calls[0][0] as {
        where: { id: { in: string[] } };
      };
      expect(deleteArgs.where.id.in).toEqual([checklistItemId]);
    });

    it('toggles a single subtask from the task card', async () => {
      vi.mocked(db.task.findFirst)
        .mockResolvedValueOnce({ id: taskId } as never) // ownership check
        .mockResolvedValueOnce({
          ...mockDbTask,
          checklist: [{ id: checklistItemId, title: 'Verify tests', isCompleted: true, order: 0 }],
        } as never); // getTask read back
      vi.mocked(db.checklistItem.findFirst).mockResolvedValueOnce({
        id: checklistItemId,
        taskId,
        title: 'Verify tests',
        isCompleted: false,
        order: 0,
      } as never);
      vi.mocked(db.checklistItem.update).mockResolvedValueOnce({} as never);

      const req = await createAuthenticatedRequest(
        `http://localhost:3000/api/tasks/${taskId}/checklist/${checklistItemId}`,
        USER_A,
        { method: 'PATCH', body: JSON.stringify({ isCompleted: true }) }
      );
      const res = await patchChecklistItem(req, {
        params: Promise.resolve({ id: taskId, itemId: checklistItemId }),
      });
      const json = await res.json();

      expect(res.status).toBe(200);
      const updateArgs = vi.mocked(db.checklistItem.update).mock.calls[0][0] as {
        data: { isCompleted: boolean };
      };
      expect(updateArgs.data.isCompleted).toBe(true);
      expect(json.data.checklist[0].isCompleted).toBe(true);
    });
  });

  describe('GET /api/tasks & /api/tasks/[id]', () => {
    it('lists tasks filtered by user with pagination', async () => {
      vi.mocked(db.task.findMany).mockResolvedValueOnce([mockDbTask as any]);
      vi.mocked(db.task.count).mockResolvedValueOnce(1);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/tasks?page=1&limit=20', USER_A);
      const res = await getTasks(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data).toHaveLength(1);
      expect(json.data[0].id).toBe(taskId);
      expect(json.meta.total).toBe(1);
    });

    it('returns 404 if task belongs to another user', async () => {
      vi.mocked(db.task.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/tasks/${taskId}`, USER_B);
      const res = await getTask(req, { params: Promise.resolve({ id: taskId }) });
      const json = await res.json();

      expect(res.status).toBe(404);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/tasks', () => {
    it('creates a task successfully when all relationships belong to user', async () => {
      vi.mocked(db.project.findFirst).mockResolvedValueOnce({ id: projectId, userId: USER_A.id } as any);
      vi.mocked(db.goal.findFirst).mockResolvedValueOnce({ id: goalId, userId: USER_A.id } as any);
      vi.mocked(db.task.create).mockResolvedValueOnce({
        ...mockDbTask,
        projectId,
        goalId,
      } as any);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/tasks', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Complete Phase 5',
          priority: 'P1_URGENT',
          projectId,
          goalId,
        }),
      });

      const res = await postTasks(req);
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.success).toBe(true);
      expect(json.data.projectId).toBe(projectId);
    });

    it('rejects cross-user project linking with 400 VALIDATION_ERROR', async () => {
      // User A tries to link to User B's project
      vi.mocked(db.project.findFirst).mockResolvedValueOnce(null); // not found under USER_A

      const req = await createAuthenticatedRequest('http://localhost:3000/api/tasks', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Malicious Task',
          projectId, // belongs to User B
        }),
      });

      const res = await postTasks(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error.message).toContain('Project not found or belongs to another user');
    });

    it('rejects cross-user goal linking with 400 VALIDATION_ERROR', async () => {
      vi.mocked(db.goal.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/tasks', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Malicious Task',
          goalId, // belongs to User B
        }),
      });

      const res = await postTasks(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error.message).toContain('Goal not found or belongs to another user');
    });

    it('rejects cross-user parent task linking with 400 VALIDATION_ERROR', async () => {
      vi.mocked(db.task.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/tasks', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Malicious Task',
          parentTaskId,
        }),
      });

      const res = await postTasks(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error.message).toContain('Parent task not found or belongs to another user');
    });
  });

  describe('DELETE /api/tasks/[id] non-destructive note detachment', () => {
    it('detaches attached notes with audit metadata before deleting task', async () => {
      vi.mocked(db.task.findFirst).mockResolvedValueOnce(mockDbTask as any);
      vi.mocked(db.note.updateMany).mockResolvedValueOnce({ count: 2 } as any);
      vi.mocked(db.task.delete).mockResolvedValueOnce(mockDbTask as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/tasks/${taskId}`, USER_A, {
        method: 'DELETE',
      });

      const res = await deleteTask(req, { params: Promise.resolve({ id: taskId }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(db.note.updateMany).toHaveBeenCalledWith({
        where: { taskId, userId: USER_A.id },
        data: expect.objectContaining({
          detachedParentTitle: 'Complete Phase 5',
          detachedParentType: 'TASK',
          taskId: null,
        }),
      });
      expect(db.task.delete).toHaveBeenCalledWith({ where: { id: taskId } });
    });
  });

  describe('POST /api/tasks/[id]/complete recurrence & duplicate prevention', () => {
    it('completes recurring task and creates next occurrence instance', async () => {
      const recurringTask = {
        ...mockDbTask,
        dueDate: new Date('2026-10-15T00:00:00.000Z'),
        recurrenceRule: { frequency: 'DAILY', interval: 1 },
      };

      vi.mocked(db.task.findFirst).mockResolvedValueOnce(recurringTask as any);
      vi.mocked(db.task.update).mockResolvedValueOnce({
        ...recurringTask,
        status: 'DONE',
        completedAt: new Date(),
      } as any);
      // Duplicate prevention query returns null (no duplicate exists)
      vi.mocked(db.task.findFirst).mockResolvedValueOnce(null);
      vi.mocked(db.task.create).mockResolvedValueOnce({
        ...recurringTask,
        id: 'next-task-id',
        status: 'TODO',
        dueDate: new Date('2026-10-16T00:00:00.000Z'),
        parentTaskId: taskId,
      } as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/tasks/${taskId}/complete`, USER_A, {
        method: 'POST',
      });

      const res = await completeTask(req, { params: Promise.resolve({ id: taskId }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.completedTask.status).toBe('DONE');
      expect(json.data.nextTask).not.toBeNull();
      expect(db.task.create).toHaveBeenCalled();
    });

    it('prevents duplicate next instance creation if one already exists for that schedule slot', async () => {
      const recurringTask = {
        ...mockDbTask,
        dueDate: new Date('2026-10-15T00:00:00.000Z'),
        recurrenceRule: { frequency: 'DAILY', interval: 1 },
      };

      vi.mocked(db.task.findFirst).mockResolvedValueOnce(recurringTask as any);
      vi.mocked(db.task.update).mockResolvedValueOnce({
        ...recurringTask,
        status: 'DONE',
        completedAt: new Date(),
      } as any);
      // Duplicate check: An instance already exists for this slot!
      vi.mocked(db.task.findFirst).mockResolvedValueOnce({
        id: 'existing-instance-id',
        parentTaskId: taskId,
        dueDate: new Date('2026-10-16T00:00:00.000Z'),
      } as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/tasks/${taskId}/complete`, USER_A, {
        method: 'POST',
      });

      const res = await completeTask(req, { params: Promise.resolve({ id: taskId }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.nextTask).toBeNull(); // prevented duplicate
      expect(db.task.create).not.toHaveBeenCalled();
    });
  });
});
