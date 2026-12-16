// Life OS — Home Daily Planning Routes & Aggregation Test Suite
// Standards: FR-HOME-001..005, NFR-SEC-003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db } from '@lifeos/database';
import { USER_A, createAuthenticatedRequest } from '../helpers/test-auth';
import { GET as getHomeSnapshot } from '../../src/app/api/home/snapshot/route';

vi.mock('@lifeos/database', () => {
  return {
    db: {
      task: {
        findMany: vi.fn(),
        count: vi.fn(),
      },
      project: {
        findMany: vi.fn(),
      },
      goal: {
        findMany: vi.fn(),
      },
      habitDefinition: {
        findMany: vi.fn(),
      },
      userPreferences: {
        findUnique: vi.fn(),
      },
    },
  };
});

describe('Home Daily Planning Snapshot API', () => {
  const targetDateStr = '2026-10-29';

  beforeEach(() => {
    vi.clearAllMocks();
    // "Today" is resolved in the user's stored timezone.
    vi.mocked(db.userPreferences.findUnique).mockResolvedValue({
      timezone: 'Africa/Cairo',
    } as never);
  });

  it('aggregates daily snapshot with priorities, overdue, upcoming, habits, and progress', async () => {
    // 1. Priorities
    vi.mocked(db.task.findMany)
      .mockResolvedValueOnce([
        {
          id: 't-1',
          userId: USER_A.id,
          title: 'Priority Task 1',
          priority: 'P1_URGENT',
          status: 'TODO',
          dueDate: new Date(targetDateStr),
          dueTime: null,
          timezone: null,
          projectId: null,
          goalId: null,
          parentTaskId: null,
          recurrenceRule: null,
          isPinnedForToday: true,
          completedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          checklist: [],
        },
      ] as any)
      // 2. Overdue
      .mockResolvedValueOnce([
        {
          id: 't-overdue',
          userId: USER_A.id,
          title: 'Overdue Task',
          priority: 'P2_HIGH',
          status: 'TODO',
          dueDate: new Date('2026-10-25'),
          dueTime: null,
          timezone: null,
          projectId: null,
          goalId: null,
          parentTaskId: null,
          recurrenceRule: null,
          isPinnedForToday: false,
          completedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          checklist: [],
        },
      ] as any)
      // 3. Upcoming tasks
      .mockResolvedValueOnce([
        {
          id: 't-upcoming',
          title: 'Upcoming Task',
          dueDate: new Date('2026-10-31'),
          priority: 'P3_MEDIUM',
          status: 'TODO',
        },
      ] as any);

    // Upcoming projects
    vi.mocked(db.project.findMany).mockResolvedValueOnce([
      {
        id: 'p-upcoming',
        name: 'Upcoming Project',
        targetDate: new Date('2026-11-02'),
        status: 'ACTIVE',
      },
    ] as any);

    // Upcoming goals
    vi.mocked(db.goal.findMany).mockResolvedValueOnce([
      {
        id: 'g-upcoming',
        title: 'Upcoming Goal',
        targetDate: new Date('2026-11-04'),
        status: 'ACTIVE',
      },
    ] as any);

    // Task counts: total 2, completed 1
    vi.mocked(db.task.count)
      .mockResolvedValueOnce(2) // total today tasks
      .mockResolvedValueOnce(1); // completed today tasks

    // Habits: 1 active habit scheduled for today with no check-in yet
    vi.mocked(db.habitDefinition.findMany).mockResolvedValueOnce([
      {
        id: 'h-1',
        userId: USER_A.id,
        title: 'Morning Meditation',
        type: 'POSITIVE',
        desiredOutcome: 'Mindfulness',
        cues: 'After waking up',
        consequences: null,
        replacementHabitId: null,
        replacementHabit: null,
        isArchived: false,
        isPaused: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        schedule: {
          id: 'sch-1',
          habitDefinitionId: 'h-1',
          frequency: 'DAILY',
          preferredTimeOfDay: 'MORNING',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        records: [], // Not completed today
      },
    ] as any);

    const req = await createAuthenticatedRequest(`http://localhost:3000/api/home/snapshot?date=${targetDateStr}`, USER_A);
    const res = await getHomeSnapshot(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.date).toBe(targetDateStr);
    expect(json.data.priorities).toHaveLength(1);
    expect(json.data.overdueTasks).toHaveLength(1);
    expect(json.data.upcomingDeadlines).toHaveLength(3); // 1 task + 1 project + 1 goal
    expect(json.data.pendingHabits).toHaveLength(1);
    expect(json.data.completedTasksCount).toBe(1);
    expect(json.data.totalTasksCount).toBe(2);
    expect(json.data.completedHabitsCount).toBe(0);
    expect(json.data.totalHabitsCount).toBe(1);

    // Progress: (1 task completed + 0 habit completed) / (2 tasks + 1 habit) = 1 / 3 = 33%
    expect(json.data.dailyProgressPercentage).toBe(33);
  });

  it('excludes completed and cancelled tasks from Today\'s Priorities', async () => {
    vi.mocked(db.task.findMany).mockResolvedValue([] as never);
    vi.mocked(db.task.count).mockResolvedValue(0 as never);
    vi.mocked(db.project.findMany).mockResolvedValue([] as never);
    vi.mocked(db.goal.findMany).mockResolvedValue([] as never);
    vi.mocked(db.habitDefinition.findMany).mockResolvedValue([] as never);

    const req = await createAuthenticatedRequest(
      'http://localhost:3000/api/home/snapshot?date=2026-12-15',
      USER_A
    );
    const res = await getHomeSnapshot(req);
    expect(res.status).toBe(200);

    const prioritiesArgs = vi.mocked(db.task.findMany).mock.calls[0][0] as {
      where: { status: { notIn: string[] }; OR: unknown[] };
    };
    // A finished task must leave the list.
    expect(prioritiesArgs.where.status).toEqual({ notIn: ['DONE', 'CANCELLED'] });
  });

  it('resolves "today" in the user\'s stored timezone', async () => {
    vi.mocked(db.task.findMany).mockResolvedValue([] as never);
    vi.mocked(db.task.count).mockResolvedValue(0 as never);
    vi.mocked(db.project.findMany).mockResolvedValue([] as never);
    vi.mocked(db.goal.findMany).mockResolvedValue([] as never);
    vi.mocked(db.habitDefinition.findMany).mockResolvedValue([] as never);
    vi.mocked(db.userPreferences.findUnique).mockResolvedValue({
      timezone: 'Pacific/Kiritimati', // UTC+14
    } as never);

    const req = await createAuthenticatedRequest(
      'http://localhost:3000/api/home/snapshot?date=2026-12-15T12:00:00.000Z',
      USER_A
    );
    const res = await getHomeSnapshot(req);
    const json = await res.json();

    // 12:00 UTC on the 15th is already 02:00 on the 16th at UTC+14.
    expect(json.data.date).toBe('2026-12-16');
  });
});
