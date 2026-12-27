// Life OS — Projects Service Layer
// Standards: FR-PROJ-001 through FR-PROJ-007, NFR-SEC-003, ADR 0001 §8.1

import {
  calculateProjectProgress,
  type CreateMilestoneInput,
  type CreateProjectInput,
  type ProjectDto,
  type ProjectMilestone,
  type ProjectQueryFilter,
  type ProjectStatus,
  type UpdateMilestoneInput,
  type UpdateProjectInput,
} from '@lifeos/contracts';
import { db, Prisma, type Project, type ProjectMilestone as DbProjectMilestone } from '@lifeos/database';
import { parsePagination, ServiceError } from './base.service';
import { areaSelect, areaWhere, assertOwnedLink, decimalString, searchWhere, serializeArea, subtractDecimalStrings } from './connected.shared';
import type { CurrencyTotalsDto } from '@lifeos/contracts';

function serializeMilestone(m: DbProjectMilestone): ProjectMilestone {
  return {
    id: m.id,
    projectId: m.projectId,
    title: m.title,
    targetDate: m.targetDate ? (m.targetDate instanceof Date ? m.targetDate.toISOString().slice(0, 10) : String(m.targetDate).slice(0, 10)) : null,
    isCompleted: m.isCompleted ?? false,
    order: m.order ?? 0,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

type ProjectRelations = { milestones?: DbProjectMilestone[]; tasks?: { id: string; status: string }[]; area?: { id: string; name: string; colorTag: string | null; iconTag: string | null } | null; goal?: { id: string; title: string } | null };
const projectInclude = { milestones: { orderBy: { order: 'asc' as const } }, tasks: { select: { id: true, status: true } }, area: areaSelect, goal: { select: { id: true, title: true } } };
function serializeProject(p: Project & ProjectRelations, spendByCurrency?: CurrencyTotalsDto[]): ProjectDto {
  const milestones: ProjectMilestone[] = (p.milestones ?? []).map(serializeMilestone);
  const totalTasks = p.tasks?.length ?? 0;
  const completedTasks = (p.tasks ?? []).filter((t) => t.status === 'DONE').length;
  const progressPercentage = calculateProjectProgress(completedTasks, totalTasks, milestones);

  return {
    id: p.id,
    userId: p.userId,
    name: p.name,
    description: p.description ?? null,
    status: p.status as ProjectStatus,
    targetDate: p.targetDate ? (p.targetDate instanceof Date ? p.targetDate.toISOString().slice(0, 10) : String(p.targetDate).slice(0, 10)) : null,
    colorTag: p.colorTag ?? null,
    iconTag: p.iconTag ?? null,
    goalId: p.goalId ?? null,
    areaId: p.areaId ?? null,
    area: serializeArea(p.area),
    goal: p.goal ?? null,
    spendByCurrency,
    droppedAt: p.droppedAt ? p.droppedAt.toISOString() : null,
    milestones,
    progressPercentage,
    taskCounts: {
      total: totalTasks,
      completed: completedTasks,
    },
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export class ProjectsService {
  static async listProjects(
    userId: string,
    filter?: ProjectQueryFilter
  ): Promise<{ items: ProjectDto[]; total: number; page: number; limit: number; hasMore: boolean }> {
    const { page, limit, skip, take } = parsePagination(filter);

    const where: Prisma.ProjectWhereInput = {
      userId,
      ...(filter?.status
        ? Array.isArray(filter.status)
          ? { status: { in: filter.status as string[] } }
          : { status: filter.status as string }
        : filter?.includeArchived
        ? {}
        : { status: { notIn: ['ARCHIVED', 'DROPPED'] } }),
      ...(filter?.goalId ? { goalId: filter.goalId } : {}),
      ...areaWhere(filter?.areaId),
      ...searchWhere(['name', 'description'], filter?.search),
    };

    const [items, total] = await Promise.all([
      db.project.findMany({
        where,
        include: projectInclude,
        orderBy: [{ targetDate: 'asc' }, { createdAt: 'desc' }],
        skip,
        take,
      }),
      db.project.count({ where }),
    ]);

    return {
      items: items.map((p) => serializeProject(p)),
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  static async getProject(userId: string, id: string): Promise<ProjectDto> {
    const project = await db.project.findFirst({
      where: { id, userId },
      include: projectInclude,
    });
    if (!project) {
      throw ServiceError.notFound('Project not found');
    }
    return serializeProject(project, await ProjectsService.spendByCurrency(userId, id));
  }

  /** Per-currency project finance totals. Currencies are never combined and
   * amounts stay exact decimal strings end to end. */
  static async spendByCurrency(userId: string, projectId: string): Promise<CurrencyTotalsDto[]> {
    const grouped = await db.transaction.groupBy({
      by: ['currency', 'type'],
      where: { userId, projectId },
      _sum: { amount: true },
    });
    const byCurrency = new Map<string, { income: string; expense: string }>();
    for (const row of grouped) {
      const entry = byCurrency.get(row.currency) ?? { income: '0.00', expense: '0.00' };
      if (row.type === 'INCOME') entry.income = decimalString(row._sum.amount);
      else entry.expense = decimalString(row._sum.amount);
      byCurrency.set(row.currency, entry);
    }
    return [...byCurrency.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([currency, t]) => ({
      currency,
      incomeTotal: t.income,
      expenseTotal: t.expense,
      netTotal: subtractDecimalStrings(t.income, t.expense),
    }));
  }

  static async createProject(userId: string, input: CreateProjectInput): Promise<ProjectDto> {
    // Cross-user relationship validation: Goal
    if (input.goalId) {
      const goal = await db.goal.findFirst({ where: { id: input.goalId, userId } });
      if (!goal) {
        throw ServiceError.badRequest('Goal not found or belongs to another user', [
          { field: 'goalId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_GOAL_NOT_FOUND' },
        ]);
      }
    }

    await assertOwnedLink(userId, 'area', input.areaId);

    const created = await db.project.create({
      data: {
        userId,
        name: input.name,
        description: input.description ?? null,
        status: input.status ?? 'PLANNING',
        targetDate: input.targetDate ? new Date(input.targetDate) : null,
        colorTag: input.colorTag ?? null,
        iconTag: input.iconTag ?? null,
        goalId: input.goalId ?? null,
        areaId: input.areaId ?? null,
        milestones: input.milestones && input.milestones.length > 0
          ? {
              create: input.milestones.map((m, index) => ({
                title: m.title,
                targetDate: m.targetDate ? new Date(m.targetDate) : null,
                isCompleted: m.isCompleted ?? false,
                order: m.order ?? index,
              })),
            }
          : undefined,
      },
      include: projectInclude,
    });

    return serializeProject(created);
  }

  static async updateProject(userId: string, id: string, input: UpdateProjectInput): Promise<ProjectDto> {
    const existing = await db.project.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Project not found');
    }

    if (input.goalId && input.goalId !== existing.goalId) {
      const goal = await db.goal.findFirst({ where: { id: input.goalId, userId } });
      if (!goal) {
        throw ServiceError.badRequest('Goal not found or belongs to another user', [
          { field: 'goalId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_GOAL_NOT_FOUND' },
        ]);
      }
    }

    if (input.areaId && input.areaId !== existing.areaId) await assertOwnedLink(userId, 'area', input.areaId);

    const updated = await db.project.update({
      where: { id },
      data: {
        name: input.name ?? existing.name,
        description: input.description !== undefined ? input.description : existing.description,
        status: input.status ?? existing.status,
        droppedAt:
          input.status === 'DROPPED'
            ? existing.droppedAt ?? new Date()
            : input.status !== undefined
              ? null
              : existing.droppedAt,
        targetDate: input.targetDate !== undefined ? (input.targetDate ? new Date(input.targetDate) : null) : existing.targetDate,
        colorTag: input.colorTag !== undefined ? input.colorTag : existing.colorTag,
        iconTag: input.iconTag !== undefined ? input.iconTag : existing.iconTag,
        goalId: input.goalId !== undefined ? input.goalId : existing.goalId,
        areaId: input.areaId !== undefined ? input.areaId : existing.areaId,
      },
      include: projectInclude,
    });

    return serializeProject(updated);
  }

  static async deleteProject(userId: string, id: string): Promise<void> {
    const existing = await db.project.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Project not found');
    }

    // Non-destructive note detachment hook (FR-NOTE-002, ADR 0001 §8.1)
    await db.note.updateMany({
      where: { projectId: id, userId },
      data: {
        detachedParentTitle: existing.name,
        detachedParentType: 'PROJECT',
        detachedAt: new Date(),
        projectId: null,
      },
    });

    // Delete project (PostgreSQL/Prisma foreign key has onDelete: SetNull on Task.projectId, preserving linked tasks)
    await db.project.delete({ where: { id } });
  }

  static async addMilestone(userId: string, projectId: string, input: CreateMilestoneInput): Promise<ProjectMilestone> {
    const project = await db.project.findFirst({
      where: { id: projectId, userId },
    });
    if (!project) {
      throw ServiceError.notFound('Project not found');
    }

    const milestone = await db.projectMilestone.create({
      data: {
        projectId,
        title: input.title,
        targetDate: input.targetDate ? new Date(input.targetDate) : null,
        isCompleted: input.isCompleted ?? false,
        order: input.order ?? 0,
      },
    });

    return serializeMilestone(milestone);
  }

  static async updateMilestone(
    userId: string,
    projectId: string,
    milestoneId: string,
    input: UpdateMilestoneInput
  ): Promise<ProjectMilestone> {
    const project = await db.project.findFirst({
      where: { id: projectId, userId },
    });
    if (!project) {
      throw ServiceError.notFound('Project not found');
    }

    const existingMilestone = await db.projectMilestone.findFirst({
      where: { id: milestoneId, projectId },
    });
    if (!existingMilestone) {
      throw ServiceError.notFound('Milestone not found');
    }

    const updated = await db.projectMilestone.update({
      where: { id: milestoneId },
      data: {
        title: input.title ?? existingMilestone.title,
        targetDate: input.targetDate !== undefined ? (input.targetDate ? new Date(input.targetDate) : null) : existingMilestone.targetDate,
        isCompleted: input.isCompleted !== undefined ? input.isCompleted : existingMilestone.isCompleted,
        order: input.order !== undefined ? input.order : existingMilestone.order,
      },
    });

    return serializeMilestone(updated);
  }

  static async deleteMilestone(userId: string, projectId: string, milestoneId: string): Promise<void> {
    const project = await db.project.findFirst({
      where: { id: projectId, userId },
    });
    if (!project) {
      throw ServiceError.notFound('Project not found');
    }

    const existingMilestone = await db.projectMilestone.findFirst({
      where: { id: milestoneId, projectId },
    });
    if (!existingMilestone) {
      throw ServiceError.notFound('Milestone not found');
    }

    await db.projectMilestone.delete({ where: { id: milestoneId } });
  }
}
