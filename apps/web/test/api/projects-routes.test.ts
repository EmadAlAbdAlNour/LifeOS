// Life OS — Projects Routes & Dynamic Progress & Cross-User Security Test Suite
// Standards: FR-PROJ-001..007, NFR-SEC-003, NFR-VAL-001..003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db } from '@lifeos/database';
import { USER_A, USER_B, createAuthenticatedRequest } from '../helpers/test-auth';
import { GET as getProjects, POST as postProjects } from '../../src/app/api/projects/route';
import { GET as getProject, DELETE as deleteProject } from '../../src/app/api/projects/[id]/route';
import { POST as postMilestone } from '../../src/app/api/projects/[id]/milestones/route';
import { PATCH as patchMilestone } from '../../src/app/api/projects/[id]/milestones/[milestoneId]/route';

vi.mock('@lifeos/database', () => {
  return {
    db: {
      project: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
      },
      projectMilestone: {
        create: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      goal: {
        findFirst: vi.fn(),
      },
      note: {
        updateMany: vi.fn(),
      },
      transaction: {
        groupBy: vi.fn(),
      },
    },
  };
});

describe('Projects API Routes & Dynamic Progress', () => {
  const projectId = 'b2222222-2222-4222-8222-222222222222';
  const goalId = 'c3333333-3333-4333-8333-333333333333';
  const milestoneId = 'd4444444-4444-4444-8444-444444444444';

  const mockDbProject = {
    id: projectId,
    userId: USER_A.id,
    name: 'Life OS Launch',
    description: 'Personal Management System',
    status: 'ACTIVE',
    targetDate: new Date('2026-11-01T00:00:00.000Z'),
    colorTag: '#3b82f6',
    iconTag: 'rocket',
    goalId: null,
    createdAt: new Date('2026-10-29T00:00:00.000Z'),
    updatedAt: new Date('2026-10-29T00:00:00.000Z'),
    milestones: [
      {
        id: 'm1111111-1111-4111-8111-111111111111',
        projectId,
        title: 'Backend Implementation',
        targetDate: new Date('2026-10-31T00:00:00.000Z'),
        isCompleted: true,
        order: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'm2222222-2222-4222-8222-222222222222',
        projectId,
        title: 'Frontend Implementation',
        targetDate: new Date('2026-11-01T00:00:00.000Z'),
        isCompleted: false,
        order: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    tasks: [
      { id: 't1', status: 'DONE' },
      { id: 't2', status: 'TODO' },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Milestone completion (FR-PROJ-005)', () => {
    it('marks a milestone complete so the counter can move', async () => {
      vi.mocked(db.project.findFirst).mockResolvedValueOnce(mockDbProject as never);
      vi.mocked(db.projectMilestone.findFirst).mockResolvedValueOnce({
        id: milestoneId,
        projectId,
        title: 'Ship beta',
        targetDate: null,
        isCompleted: false,
        order: 0,
      } as never);
      vi.mocked(db.projectMilestone.update).mockResolvedValueOnce({
        id: milestoneId,
        projectId,
        title: 'Ship beta',
        targetDate: null,
        isCompleted: true,
        order: 0,
        createdAt: new Date('2026-10-01T00:00:00.000Z'),
        updatedAt: new Date('2026-10-02T00:00:00.000Z'),
      } as never);

      const req = await createAuthenticatedRequest(
        `http://localhost:3000/api/projects/${projectId}/milestones/${milestoneId}`,
        USER_A,
        { method: 'PATCH', body: JSON.stringify({ isCompleted: true }) }
      );
      const res = await patchMilestone(req, {
        params: Promise.resolve({ id: projectId, milestoneId }),
      });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.data.isCompleted).toBe(true);
    });
  });

  describe('GET /api/projects & Dynamic Progress', () => {
    it('lists projects with calculated progress percentage based on tasks', async () => {
      vi.mocked(db.project.findMany).mockResolvedValueOnce([mockDbProject as any]);
      vi.mocked(db.project.count).mockResolvedValueOnce(1);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/projects', USER_A);
      const res = await getProjects(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data[0].id).toBe(projectId);
      // 1 done of 2 total tasks = 50%
      expect(json.data[0].progressPercentage).toBe(50);
      expect(json.data[0].taskCounts.total).toBe(2);
      expect(json.data[0].taskCounts.completed).toBe(1);
    });

    it('falls back to milestone completion when linked task count is 0', async () => {
      const projectWithoutTasks = {
        ...mockDbProject,
        tasks: [],
      };
      vi.mocked(db.project.findFirst).mockResolvedValueOnce(projectWithoutTasks as any);
      vi.mocked(db.transaction.groupBy).mockResolvedValueOnce([] as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/projects/${projectId}`, USER_A);
      const res = await getProject(req, { params: Promise.resolve({ id: projectId }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      // 1 completed milestone out of 2 = 50%
      expect(json.data.progressPercentage).toBe(50);
    });

    it('returns 404 if project belongs to another user', async () => {
      vi.mocked(db.project.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/projects/${projectId}`, USER_B);
      const res = await getProject(req, { params: Promise.resolve({ id: projectId }) });
      const json = await res.json();

      expect(res.status).toBe(404);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/projects & Cross-User Security', () => {
    it('creates project successfully when goalId belongs to authenticated user', async () => {
      vi.mocked(db.goal.findFirst).mockResolvedValueOnce({ id: goalId, userId: USER_A.id } as any);
      vi.mocked(db.project.create).mockResolvedValueOnce({
        ...mockDbProject,
        goalId,
      } as any);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/projects', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          name: 'Life OS Launch',
          status: 'ACTIVE',
          goalId,
        }),
      });

      const res = await postProjects(req);
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.success).toBe(true);
      expect(json.data.goalId).toBe(goalId);
    });

    it('rejects cross-user goal linking with 400 VALIDATION_ERROR', async () => {
      vi.mocked(db.goal.findFirst).mockResolvedValueOnce(null); // not found under USER_A

      const req = await createAuthenticatedRequest('http://localhost:3000/api/projects', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          name: 'Malicious Project',
          goalId, // belongs to User B
        }),
      });

      const res = await postProjects(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error.message).toContain('Goal not found or belongs to another user');
    });
  });

  describe('DELETE /api/projects/[id] non-destructive note detachment', () => {
    it('detaches notes before deleting project without deleting linked tasks', async () => {
      vi.mocked(db.project.findFirst).mockResolvedValueOnce(mockDbProject as any);
      vi.mocked(db.note.updateMany).mockResolvedValueOnce({ count: 1 } as any);
      vi.mocked(db.project.delete).mockResolvedValueOnce(mockDbProject as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/projects/${projectId}`, USER_A, {
        method: 'DELETE',
      });

      const res = await deleteProject(req, { params: Promise.resolve({ id: projectId }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(db.note.updateMany).toHaveBeenCalledWith({
        where: { projectId, userId: USER_A.id },
        data: expect.objectContaining({
          detachedParentTitle: 'Life OS Launch',
          detachedParentType: 'PROJECT',
          projectId: null,
        }),
      });
      expect(db.project.delete).toHaveBeenCalledWith({ where: { id: projectId } });
    });
  });

  describe('POST /api/projects/[id]/milestones', () => {
    it('creates milestone under project', async () => {
      vi.mocked(db.project.findFirst).mockResolvedValueOnce(mockDbProject as any);
      vi.mocked(db.projectMilestone.create).mockResolvedValueOnce({
        id: 'm-new',
        projectId,
        title: 'New Milestone',
        targetDate: null,
        isCompleted: false,
        order: 2,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/projects/${projectId}/milestones`, USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'New Milestone',
          order: 2,
        }),
      });

      const res = await postMilestone(req, { params: Promise.resolve({ id: projectId }) });
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.success).toBe(true);
      expect(json.data.title).toBe('New Milestone');
    });
  });
});
