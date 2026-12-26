// Life OS — Goals & Progress Engine Service Layer
// Standards: FR-GOAL-001 through FR-GOAL-007, NFR-SEC-003, ADR 0001 §8.1

import {
  calculateHabitConsistency,
  calculateNumericGoalProgress,
  type CreateGoalInput,
  type CreateGoalMilestoneInput,
  type GoalDto,
  type GoalMetricType,
  type GoalMilestone,
  type GoalQueryFilter,
  type GoalStatus,
  type GoalVelocityStatus,
  type UpdateGoalInput,
  type UpdateGoalMilestoneInput,
} from '@lifeos/contracts';
import { db, Prisma, type Goal, type GoalMilestone as DbGoalMilestone } from '@lifeos/database';
import { parsePagination, ServiceError } from './base.service';
import { areaSelect, areaWhere, assertOwnedLink, searchWhere, serializeArea } from './connected.shared';

type LinkedHabit = {
  id: string; title: string; createdAt: Date; isPaused: boolean; isArchived: boolean;
  schedule?: { frequency: string; targetDaysOfWeek: number[]; targetCountPerPeriod: number | null } | null;
  records?: { timestamp: Date; recordType: string }[];
};
type GoalWithRelations = Goal & {
  milestones?: DbGoalMilestone[];
  tasks?: { id: string; status: string }[];
  projects?: { tasks?: { id: string; status: string }[] }[];
  area?: { id: string; name: string; colorTag: string | null; iconTag: string | null } | null;
  habitDefinitions?: LinkedHabit[];
};
const goalInclude = {
  milestones: { orderBy: { order: 'asc' as const } },
  tasks: { select: { id: true, status: true } },
  projects: { include: { tasks: { select: { id: true, status: true } } } },
  area: areaSelect,
  habitDefinitions: {
    where: { isArchived: false },
    select: {
      id: true, title: true, createdAt: true, isPaused: true, isArchived: true,
      schedule: { select: { frequency: true, targetDaysOfWeek: true, targetCountPerPeriod: true } },
      records: {
        where: { timestamp: { gte: new Date(Date.now() - 31 * 86400000) } },
        select: { timestamp: true, recordType: true },
      },
    },
  },
};

/**
 * The shape `computeGoalProgress` needs. Kept structural so a caller holding a
 * partial select (the receipt joins the goal through the task's project) gets
 * the same number as the goals screen without loading the whole goal.
 */
export interface GoalProgressInput {
  metricType: string;
  initialValue?: unknown;
  currentValue?: unknown;
  targetValue?: unknown;
  milestones?: { isCompleted: boolean }[];
  tasks?: { id: string; status: string }[];
  projects?: { tasks?: { id: string; status: string }[] }[];
  /** Precomputed per-habit consistency percentages (null = not measurable). */
  habitConsistencies?: readonly (number | null)[];
}

function serializeGoalMilestone(m: DbGoalMilestone): GoalMilestone {
  return {
    id: m.id,
    goalId: m.goalId,
    title: m.title,
    targetDate: m.targetDate ? (m.targetDate instanceof Date ? m.targetDate.toISOString().slice(0, 10) : String(m.targetDate).slice(0, 10)) : null,
    targetValue: m.targetValue !== null && m.targetValue !== undefined ? Number(m.targetValue) : null,
    isCompleted: m.isCompleted ?? false,
    order: m.order ?? 0,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

export function calculateGoalVelocity(
  createdAt: Date,
  targetDate: Date | null,
  progressPercentage: number,
  now: Date = new Date()
): GoalVelocityStatus {
  if (progressPercentage >= 100) return 'ON_TRACK';
  if (!targetDate) return 'ON_TRACK';

  const targetTime = targetDate.getTime();
  const nowTime = now.getTime();

  if (nowTime > targetTime) {
    return 'EXPIRED';
  }

  const createdTime = createdAt.getTime();
  const totalDuration = Math.max(1, targetTime - createdTime);
  const elapsed = Math.max(0, nowTime - createdTime);
  const expectedProgress = (elapsed / totalDuration) * 100;

  if (progressPercentage >= expectedProgress - 5) {
    return 'ON_TRACK';
  }
  if (progressPercentage >= expectedProgress - 20) {
    return 'AT_RISK';
  }
  return 'BEHIND';
}

export function computeGoalProgress(g: GoalProgressInput): number {
  const metricType = g.metricType as GoalMetricType;

  if (metricType === 'NUMERIC') {
    const cur = g.currentValue !== null && g.currentValue !== undefined ? Number(g.currentValue) : 0;
    const init = g.initialValue !== null && g.initialValue !== undefined ? Number(g.initialValue) : 0;
    const target = g.targetValue !== null && g.targetValue !== undefined ? Number(g.targetValue) : 0;
    return calculateNumericGoalProgress(cur, init, target);
  }

  if (metricType === 'TASK_AGGREGATE') {
    // Conservative Deduplication: Collect tasks directly linked to goal plus tasks from linked projects
    const directTasks = g.tasks ?? [];
    const projectTasks = (g.projects ?? []).flatMap((p) => p.tasks ?? []);

    const taskMap = new Map<string, string>(); // taskId -> status
    for (const t of directTasks) {
      taskMap.set(t.id, t.status);
    }
    for (const t of projectTasks) {
      taskMap.set(t.id, t.status);
    }

    if (taskMap.size > 0) {
      let completedCount = 0;
      for (const status of taskMap.values()) {
        if (status === 'DONE') completedCount++;
      }
      return Math.min(100, Math.max(0, Math.round((completedCount / taskMap.size) * 100)));
    }

    // Fallback to milestones if tasks not linked
    const milestones = g.milestones ?? [];
    if (milestones.length > 0) {
      const doneMilestones = milestones.filter((m) => m.isCompleted).length;
      return Math.min(100, Math.max(0, Math.round((doneMilestones / milestones.length) * 100)));
    }

    return 0;
  }

  if (metricType === 'HABIT_CONSISTENCY') {
    const measurable = (g.habitConsistencies ?? []).filter((v): v is number => v !== null);
    if (measurable.length > 0) {
      return Math.min(100, Math.max(0, Math.round(measurable.reduce((a, b) => a + b, 0) / measurable.length)));
    }
    // No linked/measurable habits: fall back to milestones (documented).
  }

  // MILESTONE fallback
  const milestones = g.milestones ?? [];
  if (milestones.length > 0) {
    const doneMilestones = milestones.filter((m) => m.isCompleted).length;
    return Math.min(100, Math.max(0, Math.round((doneMilestones / milestones.length) * 100)));
  }

  return 0;
}

function serializeGoal(g: GoalWithRelations, timezone?: string | null): GoalDto {
  const milestones: GoalMilestone[] = (g.milestones ?? []).map(serializeGoalMilestone);
  const linkedHabits = (g.habitDefinitions ?? []).map((h) => ({
    id: h.id,
    title: h.title,
    consistency30d: calculateHabitConsistency({
      createdAt: h.createdAt, isPaused: h.isPaused, isArchived: h.isArchived,
      schedule: h.schedule ?? null, records: h.records ?? [], timezone,
    }).percentage,
  }));
  const progressPercentage = computeGoalProgress({
    ...g,
    habitConsistencies: linkedHabits.map((h) => h.consistency30d),
  });
  // «On track» is a judgement about progress, so it needs a progress figure to
  // stand on. With nothing to measure, the status word would be the same
  // fabricated verdict as a 0% ring, one layer up.
  const velocityStatus = calculateGoalVelocity(g.createdAt, g.targetDate, progressPercentage);
  // Nothing to divide: a goal with no numeric target and no linked work has
  // no progress to report, and 0% claims a measurement that never happened.
  const measurable =
    g.metricType === 'NUMERIC'
      ? g.targetValue !== null && g.targetValue !== undefined
      : g.metricType === 'HABIT_CONSISTENCY'
        ? linkedHabits.some((h) => h.consistency30d !== null) || (g.milestones ?? []).length > 0
        : (g.tasks ?? []).length > 0 ||
          (g.projects ?? []).some((p) => (p.tasks ?? []).length > 0) ||
          (g.milestones ?? []).length > 0;

  return {
    id: g.id,
    userId: g.userId,
    title: g.title,
    description: g.description ?? null,
    category: g.category ?? null,
    targetDate: g.targetDate ? (g.targetDate instanceof Date ? g.targetDate.toISOString().slice(0, 10) : String(g.targetDate).slice(0, 10)) : null,
    metricType: g.metricType as GoalMetricType,
    initialValue: g.initialValue !== null && g.initialValue !== undefined ? Number(g.initialValue) : null,
    currentValue: g.currentValue !== null && g.currentValue !== undefined ? Number(g.currentValue) : null,
    targetValue: g.targetValue !== null && g.targetValue !== undefined ? Number(g.targetValue) : null,
    unit: g.unit ?? null,
    status: g.status as GoalStatus,
    areaId: g.areaId ?? null,
    area: serializeArea(g.area),
    linkedHabits,
    milestones,
    progressPercentage,
    measurable,
    velocityStatus: measurable ? velocityStatus : undefined,
    createdAt: g.createdAt.toISOString(),
    updatedAt: g.updatedAt.toISOString(),
  };
}

export class GoalsService {
  static async listGoals(
    userId: string,
    filter?: GoalQueryFilter
  ): Promise<{ items: GoalDto[]; total: number; page: number; limit: number; hasMore: boolean }> {
    const { page, limit, skip, take } = parsePagination(filter);

    const where: Prisma.GoalWhereInput = {
      userId,
      ...(filter?.status
        ? Array.isArray(filter.status)
          ? { status: { in: filter.status as string[] } }
          : { status: filter.status as string }
        : filter?.includeArchived
        ? {}
        : { status: { not: 'ARCHIVED' } }),
      ...(filter?.metricType ? { metricType: filter.metricType } : {}),
      ...(filter?.category ? { category: filter.category } : {}),
      ...areaWhere(filter?.areaId),
      ...searchWhere(['title', 'description'], filter?.search),
    };

    const [items, total] = await Promise.all([
      db.goal.findMany({
        where,
        include: goalInclude,
        orderBy: [{ targetDate: 'asc' }, { createdAt: 'desc' }],
        skip,
        take,
      }),
      db.goal.count({ where }),
    ]);

    return {
      items: items.map((g) => serializeGoal(g)),
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  static async getGoal(userId: string, id: string): Promise<GoalDto> {
    const goal = await db.goal.findFirst({
      where: { id, userId },
      include: goalInclude,
    });
    if (!goal) {
      throw ServiceError.notFound('Goal not found');
    }
    return serializeGoal(goal);
  }

  static async createGoal(userId: string, input: CreateGoalInput): Promise<GoalDto> {
    await assertOwnedLink(userId, 'area', input.areaId);
    const created = await db.goal.create({
      data: {
        userId,
        title: input.title,
        description: input.description ?? null,
        category: input.category ?? null,
        targetDate: input.targetDate ? new Date(input.targetDate) : null,
        metricType: input.metricType,
        initialValue: input.initialValue !== undefined && input.initialValue !== null ? new Prisma.Decimal(input.initialValue) : null,
        currentValue: input.currentValue !== undefined && input.currentValue !== null ? new Prisma.Decimal(input.currentValue) : null,
        targetValue: input.targetValue !== undefined && input.targetValue !== null ? new Prisma.Decimal(input.targetValue) : null,
        unit: input.unit ?? null,
        status: input.status ?? 'ACTIVE',
        areaId: input.areaId ?? null,
        milestones: input.milestones && input.milestones.length > 0
          ? {
              create: input.milestones.map((m, index) => ({
                title: m.title,
                targetDate: m.targetDate ? new Date(m.targetDate) : null,
                targetValue: m.targetValue !== undefined && m.targetValue !== null ? new Prisma.Decimal(m.targetValue) : null,
                isCompleted: m.isCompleted ?? false,
                order: index,
              })),
            }
          : undefined,
      },
      include: goalInclude,
    });

    return serializeGoal(created);
  }

  static async updateGoal(userId: string, id: string, input: UpdateGoalInput): Promise<GoalDto> {
    const existing = await db.goal.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Goal not found');
    }

    if (input.areaId && input.areaId !== existing.areaId) await assertOwnedLink(userId, 'area', input.areaId);

    const updated = await db.goal.update({
      where: { id },
      data: {
        title: input.title ?? existing.title,
        description: input.description !== undefined ? input.description : existing.description,
        category: input.category !== undefined ? input.category : existing.category,
        targetDate: input.targetDate !== undefined ? (input.targetDate ? new Date(input.targetDate) : null) : existing.targetDate,
        initialValue: input.initialValue !== undefined && input.initialValue !== null ? new Prisma.Decimal(input.initialValue) : existing.initialValue,
        currentValue: input.currentValue !== undefined && input.currentValue !== null ? new Prisma.Decimal(input.currentValue) : existing.currentValue,
        targetValue: input.targetValue !== undefined && input.targetValue !== null ? new Prisma.Decimal(input.targetValue) : existing.targetValue,
        unit: input.unit !== undefined ? input.unit : existing.unit,
        status: input.status ?? existing.status,
        areaId: input.areaId !== undefined ? input.areaId : existing.areaId,
      },
      include: goalInclude,
    });

    return serializeGoal(updated);
  }

  static async deleteGoal(userId: string, id: string): Promise<void> {
    const existing = await db.goal.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Goal not found');
    }

    // Non-destructive note detachment hook (FR-NOTE-002, ADR 0001 §8.1)
    await db.note.updateMany({
      where: { goalId: id, userId },
      data: {
        detachedParentTitle: existing.title,
        detachedParentType: 'GOAL',
        detachedAt: new Date(),
        goalId: null,
      },
    });

    // Delete goal (Tasks and Projects linked to this goal have onDelete: SetNull)
    await db.goal.delete({ where: { id } });
  }

  static async addMilestone(userId: string, goalId: string, input: CreateGoalMilestoneInput): Promise<GoalMilestone> {
    const goal = await db.goal.findFirst({
      where: { id: goalId, userId },
    });
    if (!goal) {
      throw ServiceError.notFound('Goal not found');
    }

    const milestone = await db.goalMilestone.create({
      data: {
        goalId,
        title: input.title,
        targetDate: input.targetDate ? new Date(input.targetDate) : null,
        targetValue: input.targetValue !== undefined && input.targetValue !== null ? new Prisma.Decimal(input.targetValue) : null,
        isCompleted: input.isCompleted ?? false,
      },
    });

    return serializeGoalMilestone(milestone);
  }

  static async updateMilestone(
    userId: string,
    goalId: string,
    milestoneId: string,
    input: UpdateGoalMilestoneInput
  ): Promise<GoalMilestone> {
    const goal = await db.goal.findFirst({ where: { id: goalId, userId }, select: { id: true } });
    if (!goal) throw ServiceError.notFound('Goal not found');
    const existing = await db.goalMilestone.findFirst({ where: { id: milestoneId, goalId } });
    if (!existing) throw ServiceError.notFound('Milestone not found');
    const updated = await db.goalMilestone.update({
      where: { id: milestoneId },
      data: {
        ...(input.title !== undefined && { title: input.title }),
        ...(input.targetDate !== undefined && { targetDate: input.targetDate ? new Date(input.targetDate) : null }),
        ...(input.targetValue !== undefined && {
          targetValue: input.targetValue !== null ? new Prisma.Decimal(input.targetValue) : null,
        }),
        ...(input.isCompleted !== undefined && { isCompleted: input.isCompleted }),
        ...(input.order !== undefined && { order: input.order }),
      },
    });
    return serializeGoalMilestone(updated);
  }

  static async deleteMilestone(userId: string, goalId: string, milestoneId: string): Promise<void> {
    const goal = await db.goal.findFirst({ where: { id: goalId, userId }, select: { id: true } });
    if (!goal) throw ServiceError.notFound('Goal not found');
    const existing = await db.goalMilestone.findFirst({ where: { id: milestoneId, goalId }, select: { id: true } });
    if (!existing) throw ServiceError.notFound('Milestone not found');
    await db.goalMilestone.delete({ where: { id: milestoneId } });
  }
}
