// Life OS — Real PostgreSQL Integration & Account Erasure Cascade Test Suite
// Standards: AGENTS.md §2.2, §2.4, §5.1, §6.1, TASK-VERIFY-02

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { PrismaClient, Prisma, createPrismaClient } from '../../src/client';
import { assertSafeDisposableDatabaseUrl } from './safety-guard';
import { POST as wipeRoute } from '../../../../apps/web/src/app/api/data/wipe/route';
import { createAccessToken } from '../../../../apps/web/src/lib/auth/jwt';

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres@127.0.0.1:55432/lifeos_test';

describe('Real PostgreSQL Integration & Relational Cascade Suite', () => {
  let db: PrismaClient;

  beforeAll(async () => {
    // Enforce safety guard: reject any non-local, non-disposable target
    assertSafeDisposableDatabaseUrl(DATABASE_URL);
    db = createPrismaClient(DATABASE_URL);
    (globalThis as any).__lifeos_prisma = db;
    await db.$connect();
  });

  afterAll(async () => {
    if (db) {
      await db.$disconnect();
    }
  });

  // Helper to cleanup synthetic test users safely
  async function cleanUserByEmail(email: string) {
    try {
      const u = await db.user.findUnique({ where: { email } });
      if (u) {
        await db.user.delete({ where: { id: u.id } });
      }
    } catch {
      // Ignore not found
    }
  }

  describe('Safety Guard Verification', () => {
    it('rejects remote or non-disposable database URLs', () => {
      expect(() =>
        assertSafeDisposableDatabaseUrl('postgresql://user:pass@ep-cool-fog-123.us-east-2.aws.neon.tech/lifeos_prod')
      ).toThrowError(/SAFETY GUARD VIOLATION/);

      expect(() =>
        assertSafeDisposableDatabaseUrl('postgresql://user:pass@localhost:5432/production_db')
      ).toThrowError(/SAFETY GUARD VIOLATION.*test/);
    });

    it('accepts valid local disposable test database URL', () => {
      expect(() => assertSafeDisposableDatabaseUrl(DATABASE_URL)).not.toThrow();
    });
  });

  describe('Verification A — Database Persistence Across Fresh Connections', () => {
    const userEmail = 'test-persist@lifeos.local';

    beforeEach(async () => {
      await cleanUserByEmail(userEmail);
    });

    afterAll(async () => {
      await cleanUserByEmail(userEmail);
    });

    it('persists written records and retrieves them cleanly across independent Prisma instances', async () => {
      // 1. Create user and related records
      const user = await db.user.create({
        data: {
          email: userEmail,
          passwordHash: '$2b$12$eDummyHashForRealPostgresTestingOnly12345678901234567890',
          name: 'Persistence Tester',
          preferences: {
            create: {
              locale: 'ar',
              theme: 'DARK',
              defaultCurrency: 'USD',
            },
          },
          goals: {
            create: {
              title: 'Emergency Reserve',
              metricType: 'NUMERIC',
              initialValue: new Prisma.Decimal('1000.00'),
              targetValue: new Prisma.Decimal('5000.00'),
              currentValue: new Prisma.Decimal('2500.00'),
            },
          },
          projects: {
            create: {
              name: 'House Relocation',
              status: 'ACTIVE',
            },
          },
          habitDefinitions: {
            create: {
              title: 'Morning Walk',
              type: 'BUILD',
              schedule: {
                create: {
                  frequency: 'DAILY',
                  targetDaysOfWeek: [1, 2, 3, 4, 5],
                },
              },
            },
          },
          notes: {
            create: {
              title: 'Checklist Items',
              content: 'Inspect lease agreement and meter readings.',
              tags: ['housing', 'legal'],
            },
          },
        },
        include: {
          preferences: true,
          goals: true,
          projects: true,
          habitDefinitions: { include: { schedule: true } },
          notes: true,
        },
      });

      expect(user.id).toBeDefined();
      expect(user.preferences?.theme).toBe('DARK');
      expect(user.goals[0].targetValue?.toFixed(2)).toBe('5000.00');

      // 2. Open an entirely fresh, separate Prisma connection instance
      const freshClient = createPrismaClient(DATABASE_URL);
      try {
        const fetchedUser = await freshClient.user.findUnique({
          where: { id: user.id },
          include: {
            preferences: true,
            goals: true,
            projects: true,
            habitDefinitions: { include: { schedule: true } },
            notes: true,
          },
        });

        expect(fetchedUser).not.toBeNull();
        expect(fetchedUser?.email).toBe(userEmail);
        expect(fetchedUser?.preferences?.locale).toBe('ar');
        expect(fetchedUser?.goals[0].currentValue?.toFixed(2)).toBe('2500.00');
        expect(fetchedUser?.habitDefinitions[0].title).toBe('Morning Walk');
        expect(fetchedUser?.habitDefinitions[0].schedule?.frequency).toBe('DAILY');
        expect(fetchedUser?.notes[0].tags).toEqual(['housing', 'legal']);

        // 3. Verify updates are visible in DB
        const updated = await freshClient.user.update({
          where: { id: user.id },
          data: { name: 'Updated Persistence Tester' },
        });
        expect(updated.name).toBe('Updated Persistence Tester');

        const reRead = await db.user.findUnique({ where: { id: user.id } });
        expect(reRead?.name).toBe('Updated Persistence Tester');
      } finally {
        await freshClient.$disconnect();
      }
    });
  });

  describe('Verification D — Note Single-Parent Check Constraint', () => {
    const userEmail = 'test-singleparent@lifeos.local';
    let userId: string;
    let taskId: string;
    let projectId: string;

    beforeAll(async () => {
      await cleanUserByEmail(userEmail);
      const user = await db.user.create({
        data: {
          email: userEmail,
          passwordHash: 'dummy',
          tasks: { create: { title: 'Parent Task A' } },
          projects: { create: { name: 'Parent Project B' } },
        },
        include: { tasks: true, projects: true },
      });
      userId = user.id;
      taskId = user.tasks[0].id;
      projectId = user.projects[0].id;
    });

    afterAll(async () => {
      await cleanUserByEmail(userEmail);
    });

    it('allows a note with a single parent reference (taskId only)', async () => {
      const note = await db.note.create({
        data: {
          userId,
          title: 'Task Note',
          content: 'Details for task.',
          taskId,
        },
      });
      expect(note.taskId).toBe(taskId);
      expect(note.projectId).toBeNull();
    });

    it('allows a note with no parent reference (unlinked inbox note)', async () => {
      const note = await db.note.create({
        data: {
          userId,
          title: 'Standalone Note',
          content: 'Detached thoughts.',
        },
      });
      expect(note.taskId).toBeNull();
      expect(note.projectId).toBeNull();
      expect(note.goalId).toBeNull();
      expect(note.habitDefinitionId).toBeNull();
    });

    it('rejects insertion of a note with multiple parent references via PostgreSQL check_note_single_parent', async () => {
      await expect(
        db.note.create({
          data: {
            userId,
            title: 'Invalid Multi-Parent Note',
            content: 'This note tries to link to both a task and a project.',
            taskId,
            projectId,
          },
        })
      ).rejects.toThrow();
    });

    it('defaults tags to an empty array when omitted during creation', async () => {
      const noteWithoutTags = await db.note.create({
        data: {
          userId,
          title: 'Note Without Tags',
          content: 'No tags specified.',
        },
      });
      expect(noteWithoutTags.tags).toEqual([]);

      // Verify in raw PostgreSQL query as well
      const rawRows: any[] = await db.$queryRaw`SELECT tags FROM notes WHERE id = ${noteWithoutTags.id}::text`;
      expect(rawRows[0].tags).toEqual([]);
    });

    it('stores explicit empty and populated string arrays for tags', async () => {
      const emptyArrayNote = await db.note.create({
        data: {
          userId,
          title: 'Empty Array Note',
          content: 'Explicit empty tags.',
          tags: [],
        },
      });
      expect(emptyArrayNote.tags).toEqual([]);

      const populatedNote = await db.note.create({
        data: {
          userId,
          title: 'Populated Note',
          content: 'Multiple tags.',
          tags: ['alpha', 'beta', 'gamma'],
        },
      });
      expect(populatedNote.tags).toEqual(['alpha', 'beta', 'gamma']);
    });
  });

  describe('Verification E — Recurring Task Compound Uniqueness', () => {
    const userEmail = 'test-recurring@lifeos.local';
    let userId: string;
    let parentTaskId: string;

    beforeAll(async () => {
      await cleanUserByEmail(userEmail);
      const user = await db.user.create({
        data: {
          email: userEmail,
          passwordHash: 'dummy',
          tasks: {
            create: {
              title: 'Weekly Standup Template',
              recurrenceRule: { frequency: 'WEEKLY', interval: 1 },
            },
          },
        },
        include: { tasks: true },
      });
      userId = user.id;
      parentTaskId = user.tasks[0].id;
    });

    afterAll(async () => {
      await cleanUserByEmail(userEmail);
    });

    it('allows inserting recurring instances with different due dates for the same parent task', async () => {
      const inst1 = await db.task.create({
        data: {
          userId,
          title: 'Instance 1',
          parentTaskId,
          dueDate: new Date('2026-11-01T00:00:00.000Z'),
        },
      });

      const inst2 = await db.task.create({
        data: {
          userId,
          title: 'Instance 2',
          parentTaskId,
          dueDate: new Date('2026-11-08T00:00:00.000Z'),
        },
      });

      expect(inst1.id).toBeDefined();
      expect(inst2.id).toBeDefined();
    });

    it('rejects duplicate recurring instances with the exact same (parentTaskId, dueDate)', async () => {
      await expect(
        db.task.create({
          data: {
            userId,
            title: 'Duplicate Instance',
            parentTaskId,
            dueDate: new Date('2026-11-01T00:00:00.000Z'),
          },
        })
      ).rejects.toThrow();
    });
  });

  describe('Verification F — Transaction Integrity & Constraint Enforcement', () => {
    const userEmail = 'test-tx@lifeos.local';
    let userId: string;
    let categoryId: string;

    beforeAll(async () => {
      await cleanUserByEmail(userEmail);
      const user = await db.user.create({
        data: {
          email: userEmail,
          passwordHash: 'dummy',
          financeCategories: {
            create: {
              name: 'Groceries',
              type: 'EXPENSE',
            },
          },
        },
        include: { financeCategories: true },
      });
      userId = user.id;
      categoryId = user.financeCategories[0].id;
    });

    afterAll(async () => {
      await cleanUserByEmail(userEmail);
    });

    it('enforces check_transaction_currency on unapproved currencies (e.g. EUR)', async () => {
      await expect(
        db.transaction.create({
          data: {
            userId,
            categoryId,
            currency: 'EUR',
            amount: new Prisma.Decimal('45.00'),
            date: new Date('2026-10-31'),
            type: 'EXPENSE',
          },
        })
      ).rejects.toThrow();
    });

    it('enforces check_transaction_amount_positive on negative amounts', async () => {
      await expect(
        db.transaction.create({
          data: {
            userId,
            categoryId,
            currency: 'USD',
            amount: new Prisma.Decimal('-25.00'),
            date: new Date('2026-10-31'),
            type: 'EXPENSE',
          },
        })
      ).rejects.toThrow();
    });

    it('successfully commits valid transactions in USD, EGP, and SYP with exact decimal precision', async () => {
      const txUsd = await db.transaction.create({
        data: {
          userId,
          categoryId,
          currency: 'USD',
          amount: new Prisma.Decimal('123.45'),
          date: new Date('2026-10-31'),
          type: 'EXPENSE',
        },
      });

      const txEgp = await db.transaction.create({
        data: {
          userId,
          categoryId,
          currency: 'EGP',
          amount: new Prisma.Decimal('999.50'),
          date: new Date('2026-10-31'),
          type: 'EXPENSE',
        },
      });

      const txSyp = await db.transaction.create({
        data: {
          userId,
          categoryId,
          currency: 'SYP',
          amount: new Prisma.Decimal('150000.00'),
          date: new Date('2026-10-31'),
          type: 'EXPENSE',
        },
      });

      expect(txUsd.amount.toFixed(2)).toBe('123.45');
      expect(txEgp.amount.toFixed(2)).toBe('999.50');
      expect(txSyp.amount.toFixed(2)).toBe('150000.00');
    });

    it('rolls back completely when an interactive transaction fails mid-flight', async () => {
      const initialCount = await db.savingsTarget.count({ where: { userId } });

      await expect(
        db.$transaction(async (tx) => {
          await tx.savingsTarget.create({
            data: {
              userId,
              title: 'Should Rollback Savings Target',
              currency: 'USD',
              targetAmount: new Prisma.Decimal('500.00'),
            },
          });

          // Deliberate error to trigger rollback
          throw new Error('Simulated atomic transaction failure');
        })
      ).rejects.toThrow('Simulated atomic transaction failure');

      const afterCount = await db.savingsTarget.count({ where: { userId } });
      expect(afterCount).toBe(initialCount);
    });
  });

  describe('Verification C — Foreign-Key Cascades & SetNull Integrity', () => {
    const userEmail = 'test-cascades@lifeos.local';
    let userId: string;

    beforeEach(async () => {
      await cleanUserByEmail(userEmail);
      const user = await db.user.create({
        data: {
          email: userEmail,
          passwordHash: 'dummy',
        },
      });
      userId = user.id;
    });

    afterAll(async () => {
      await cleanUserByEmail(userEmail);
    });

    it('cascades deletion from parent task to checklist items and child instances in PostgreSQL', async () => {
      const parentTask = await db.task.create({
        data: {
          userId,
          title: 'Parent Task',
          checklist: {
            create: [
              { title: 'Sub-step 1', order: 0 },
              { title: 'Sub-step 2', order: 1 },
            ],
          },
          instances: {
            create: [
              {
                userId,
                title: 'Child Instance A',
                dueDate: new Date('2026-11-01'),
              },
            ],
          },
        },
        include: { checklist: true, instances: true },
      });

      const checklistItemId = parentTask.checklist[0].id;
      const childInstanceId = parentTask.instances[0].id;

      // Delete parent task
      await db.task.delete({ where: { id: parentTask.id } });

      // Verify PostgreSQL engine automatically deleted child items without manual code deletion
      const checkItem = await db.checklistItem.findUnique({ where: { id: checklistItemId } });
      const childTask = await db.task.findUnique({ where: { id: childInstanceId } });

      expect(checkItem).toBeNull();
      expect(childTask).toBeNull();
    });

    it('cascades deletion from project to project milestones', async () => {
      const project = await db.project.create({
        data: {
          userId,
          name: 'Renovation',
          milestones: {
            create: [{ title: 'Permits Acquired', order: 0 }],
          },
        },
        include: { milestones: true },
      });
      const milestoneId = project.milestones[0].id;

      await db.project.delete({ where: { id: project.id } });

      const checkMilestone = await db.projectMilestone.findUnique({ where: { id: milestoneId } });
      expect(checkMilestone).toBeNull();
    });

    it('cascades deletion from goal to goal milestones', async () => {
      const goal = await db.goal.create({
        data: {
          userId,
          title: 'Read 24 Books',
          milestones: {
            create: [{ title: 'Read 6 Books', order: 0 }],
          },
        },
        include: { milestones: true },
      });
      const milestoneId = goal.milestones[0].id;

      await db.goal.delete({ where: { id: goal.id } });

      const checkMilestone = await db.goalMilestone.findUnique({ where: { id: milestoneId } });
      expect(checkMilestone).toBeNull();
    });

    it('cascades deletion from habit definition to schedule and records', async () => {
      const habit = await db.habitDefinition.create({
        data: {
          userId,
          title: 'Daily Journaling',
          type: 'BUILD',
          schedule: {
            create: { frequency: 'DAILY', targetDaysOfWeek: [1, 2, 3, 4, 5, 6, 7] },
          },
          records: {
            create: [
              { userId, recordType: 'CHECK_IN', timestamp: new Date() },
            ],
          },
        },
        include: { schedule: true, records: true },
      });

      const scheduleId = habit.schedule!.id;
      const recordId = habit.records[0].id;

      await db.habitDefinition.delete({ where: { id: habit.id } });

      const checkSchedule = await db.habitSchedule.findUnique({ where: { id: scheduleId } });
      const checkRecord = await db.habitRecord.findUnique({ where: { id: recordId } });

      expect(checkSchedule).toBeNull();
      expect(checkRecord).toBeNull();
    });

    it('sets foreign key to NULL (ON DELETE SET NULL) on linked notes when parent entity is deleted', async () => {
      const task = await db.task.create({
        data: { userId, title: 'Temporary Task' },
      });

      const note = await db.note.create({
        data: {
          userId,
          title: 'Meeting Notes Linked to Task',
          content: 'Important discussions.',
          taskId: task.id,
        },
      });

      expect(note.taskId).toBe(task.id);

      // Delete the parent task
      await db.task.delete({ where: { id: task.id } });

      // Note must STILL exist, with taskId set to NULL
      const preservedNote = await db.note.findUnique({ where: { id: note.id } });
      expect(preservedNote).not.toBeNull();
      expect(preservedNote?.taskId).toBeNull();
    });
  });

  describe('Verification B & API Fidelity — Account Erasure (POST /api/data/wipe)', () => {
    const userWipeEmail = 'wipe-test-user@lifeos.local';
    const userControlEmail = 'control-user@lifeos.local';

    let userWipeId: string;
    let userControlId: string;
    let wipeAuthToken: string;

    beforeEach(async () => {
      await cleanUserByEmail(userWipeEmail);
      await cleanUserByEmail(userControlEmail);

      // 1. Create Target User first
      const wipeUser = await db.user.create({
        data: {
          email: userWipeEmail,
          passwordHash: 'dummy',
          name: 'Target for Erasure',
        },
      });
      userWipeId = wipeUser.id;

      // 2. Populate records in ALL user-owned domain tables for Target User
      await db.userPreferences.create({
        data: { userId: userWipeId, locale: 'en', theme: 'LIGHT' },
      });

      await db.refreshToken.create({
        data: {
          userId: userWipeId,
          tokenHash: 'dummy-refresh-token-hash-wipe-user',
          familyId: 'family-wipe-1',
          expiresAt: new Date(Date.now() + 86400000),
        },
      });

      const goal = await db.goal.create({
        data: {
          userId: userWipeId,
          title: 'Target Goal',
          milestones: { create: [{ title: 'Goal Milestone 1', order: 0 }] },
        },
      });

      const project = await db.project.create({
        data: {
          userId: userWipeId,
          name: 'Target Project',
          milestones: { create: [{ title: 'Project Milestone 1', order: 0 }] },
        },
      });

      const task = await db.task.create({
        data: {
          userId: userWipeId,
          title: 'Target Task',
          checklist: { create: [{ title: 'Check item 1', order: 0 }] },
        },
      });

      const habit = await db.habitDefinition.create({
        data: {
          userId: userWipeId,
          title: 'Target Habit',
          type: 'BUILD',
          schedule: { create: { frequency: 'DAILY', targetDaysOfWeek: [1, 2] } },
          records: { create: [{ userId: userWipeId, recordType: 'CHECK_IN' }] },
        },
      });

      const cat = await db.financeCategory.create({
        data: {
          userId: userWipeId,
          name: 'Target Category',
          type: 'EXPENSE',
        },
      });

      await db.transaction.create({
        data: {
          userId: userWipeId,
          categoryId: cat.id,
          currency: 'USD',
          amount: new Prisma.Decimal('10.00'),
          date: new Date('2026-10-31'),
          type: 'EXPENSE',
        },
      });

      await db.budget.create({
        data: {
          userId: userWipeId,
          categoryId: cat.id,
          currency: 'USD',
          month: '2026-10',
          amount: new Prisma.Decimal('200.00'),
        },
      });

      await db.savingsTarget.create({
        data: {
          userId: userWipeId,
          title: 'Target Savings',
          currency: 'USD',
          targetAmount: new Prisma.Decimal('500.00'),
        },
      });

      await db.note.create({
        data: {
          userId: userWipeId,
          title: 'Target Note',
          content: 'Secret personal notes to erase.',
          tags: ['private'],
          taskId: task.id,
        },
      });

      // 3. Create Control User with their own records
      const controlUser = await db.user.create({
        data: {
          email: userControlEmail,
          passwordHash: 'dummy',
          name: 'Untouched Control User',
          preferences: { create: { locale: 'ar', theme: 'DARK' } },
          tasks: { create: { title: 'Control Task - Must Remain' } },
          notes: { create: { title: 'Control Note', content: 'Must survive wipe.' } },
        },
      });
      userControlId = controlUser.id;

      // 4. Sign JWT token for Target User to invoke real route handler
      const tokenResult = await createAccessToken({ id: userWipeId, email: userWipeEmail });
      wipeAuthToken = tokenResult.token;
    });

    afterAll(async () => {
      await cleanUserByEmail(userWipeEmail);
      await cleanUserByEmail(userControlEmail);
    });

    it('rejects wipe request when unauthenticated (401)', async () => {
      const unauthReq = new Request('http://localhost:3000/api/data/wipe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: 'DELETE_ACCOUNT' }),
      });

      const res = await wipeRoute(unauthReq);
      expect(res.status).toBe(401);
    });

    it('rejects wipe request when confirmation string is invalid (400)', async () => {
      const invalidReq = new Request('http://localhost:3000/api/data/wipe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${wipeAuthToken}`,
        },
        body: JSON.stringify({ confirmation: 'INCORRECT_TEXT' }),
      });

      const res = await wipeRoute(invalidReq);
      expect(res.status).toBe(400);
    });

    it('executes real account erasure via route handler, wipes all user rows, and preserves control user', async () => {
      // Execute genuine route handler
      const wipeReq = new Request('http://localhost:3000/api/data/wipe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${wipeAuthToken}`,
        },
        body: JSON.stringify({ confirmation: 'DELETE_ACCOUNT' }),
      });

      const res = await wipeRoute(wipeReq);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.erased).toBe(true);

      // Verify the target user row is absent
      const targetUser = await db.user.findUnique({ where: { id: userWipeId } });
      expect(targetUser).toBeNull();

      // Verify EVERY user-owned table has 0 rows for this user
      const [
        prefsCount,
        tokensCount,
        tasksCount,
        checklistCount,
        projectsCount,
        projectMilestonesCount,
        goalsCount,
        goalMilestonesCount,
        habitsCount,
        schedulesCount,
        recordsCount,
        categoriesCount,
        transactionsCount,
        budgetsCount,
        savingsCount,
        notesCount,
      ] = await Promise.all([
        db.userPreferences.count({ where: { userId: userWipeId } }),
        db.refreshToken.count({ where: { userId: userWipeId } }),
        db.task.count({ where: { userId: userWipeId } }),
        db.checklistItem.count({ where: { task: { userId: userWipeId } } }),
        db.project.count({ where: { userId: userWipeId } }),
        db.projectMilestone.count({ where: { project: { userId: userWipeId } } }),
        db.goal.count({ where: { userId: userWipeId } }),
        db.goalMilestone.count({ where: { goal: { userId: userWipeId } } }),
        db.habitDefinition.count({ where: { userId: userWipeId } }),
        db.habitSchedule.count({ where: { habitDefinition: { userId: userWipeId } } }),
        db.habitRecord.count({ where: { userId: userWipeId } }),
        db.financeCategory.count({ where: { userId: userWipeId } }),
        db.transaction.count({ where: { userId: userWipeId } }),
        db.budget.count({ where: { userId: userWipeId } }),
        db.savingsTarget.count({ where: { userId: userWipeId } }),
        db.note.count({ where: { userId: userWipeId } }),
      ]);

      expect(prefsCount).toBe(0);
      expect(tokensCount).toBe(0);
      expect(tasksCount).toBe(0);
      expect(checklistCount).toBe(0);
      expect(projectsCount).toBe(0);
      expect(projectMilestonesCount).toBe(0);
      expect(goalsCount).toBe(0);
      expect(goalMilestonesCount).toBe(0);
      expect(habitsCount).toBe(0);
      expect(schedulesCount).toBe(0);
      expect(recordsCount).toBe(0);
      expect(categoriesCount).toBe(0);
      expect(transactionsCount).toBe(0);
      expect(budgetsCount).toBe(0);
      expect(savingsCount).toBe(0);
      expect(notesCount).toBe(0);

      // Verify CONTROL USER is 100% intact!
      const controlUser = await db.user.findUnique({
        where: { id: userControlId },
        include: { preferences: true, tasks: true, notes: true },
      });
      expect(controlUser).not.toBeNull();
      expect(controlUser?.email).toBe(userControlEmail);
      expect(controlUser?.tasks.length).toBe(1);
      expect(controlUser?.notes.length).toBe(1);
    });
  });
});
