// Life OS — Tasks Service Layer
// Standards: FR-TASK-001 through FR-TASK-008, NFR-SEC-003, ADR 0001 §8.1, §8.2

import {
  type CreateTaskInput,
  type TaskDto,
  type TaskPriority,
  type TaskQueryFilter,
  type TaskRecurrenceRule,
  type TaskStatus,
  type UpdateTaskInput,
  type UpdateChecklistItemInput,
} from '@lifeos/contracts';
import { db, Prisma, type Task, type ChecklistItem } from '@lifeos/database';
import { parsePagination, ServiceError } from './base.service';
import { calculateNextOccurrence } from './recurrence.service';
import { areaSelect, areaWhere, assertOwnedLink, searchWhere, serializeArea } from './connected.shared';

type TaskRelations = { checklist?: ChecklistItem[]; area?: { id: string; name: string; colorTag: string | null; iconTag: string | null } | null; project?: { id: string; name: string } | null; goal?: { id: string; title: string } | null };
const taskInclude = { checklist: { orderBy: { order: 'asc' as const } }, area: areaSelect, project: { select: { id: true, name: true } }, goal: { select: { id: true, title: true } } };
function serializeTask(t: Task & TaskRelations): TaskDto {
  return {
    id: t.id,
    userId: t.userId,
    title: t.title,
    description: t.description ?? null,
    priority: t.priority as TaskPriority,
    status: t.status as TaskStatus,
    dueDate: t.dueDate ? (t.dueDate instanceof Date ? t.dueDate.toISOString().slice(0, 10) : String(t.dueDate).slice(0, 10)) : null,
    dueTime: t.dueTime ?? null,
    timezone: t.timezone ?? null,
    projectId: t.projectId ?? null,
    goalId: t.goalId ?? null,
    areaId: t.areaId ?? null,
    area: serializeArea(t.area),
    project: t.project ?? null,
    goal: t.goal ?? null,
    inboxAt: t.inboxAt ? t.inboxAt.toISOString() : null,
    parentTaskId: t.parentTaskId ?? null,
    recurrenceRule: (t.recurrenceRule as unknown as TaskRecurrenceRule) ?? null,
    checklist: (t.checklist ?? []).map((c: ChecklistItem) => ({
      id: c.id,
      title: c.title,
      isCompleted: c.isCompleted,
      order: c.order,
    })),
    estimatedMinutes: t.estimatedMinutes ?? null,
    isPinnedForToday: t.isPinnedForToday ?? false,
    completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

export class TasksService {
  static async listTasks(
    userId: string,
    filter?: TaskQueryFilter
  ): Promise<{ items: TaskDto[]; total: number; page: number; limit: number; hasMore: boolean }> {
    const { page, limit, skip, take } = parsePagination(filter);
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    const where: Prisma.TaskWhereInput = {
      userId,
      ...(filter?.status
        ? Array.isArray(filter.status)
          ? { status: { in: filter.status as string[] } }
          : { status: filter.status as string }
        : {}),
      ...(filter?.priority
        ? Array.isArray(filter.priority)
          ? { priority: { in: filter.priority as string[] } }
          : { priority: filter.priority as string }
        : {}),
      ...(filter?.projectId ? { projectId: filter.projectId } : {}),
      ...(filter?.goalId ? { goalId: filter.goalId } : {}),
      ...areaWhere(filter?.areaId),
      ...(filter?.inInbox !== undefined ? { inboxAt: filter.inInbox ? { not: null } : null } : {}),
      ...searchWhere(['title', 'description'], filter?.search),
      ...(filter?.isPinnedForToday !== undefined ? { isPinnedForToday: filter.isPinnedForToday } : {}),
      ...(filter?.dueDate ? { dueDate: new Date(filter.dueDate) } : {}),
      ...(filter?.dueBefore || filter?.dueAfter
        ? {
            dueDate: {
              ...(filter.dueAfter ? { gte: new Date(filter.dueAfter) } : {}),
              ...(filter.dueBefore ? { lte: new Date(filter.dueBefore) } : {}),
            },
          }
        : {}),
      ...(filter?.isOverdue
        ? {
            dueDate: { lt: new Date(todayStr) },
            status: { notIn: ['DONE', 'CANCELLED'] },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.task.findMany({
        where,
        include: taskInclude,
        orderBy: [{ isPinnedForToday: 'desc' }, { dueDate: 'asc' }, { priority: 'asc' }, { createdAt: 'desc' }],
        skip,
        take,
      }),
      db.task.count({ where }),
    ]);

    return {
      items: items.map(serializeTask),
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  static async getTask(userId: string, id: string): Promise<TaskDto> {
    const task = await db.task.findFirst({
      where: { id, userId },
      include: taskInclude,
    });
    if (!task) {
      throw ServiceError.notFound('Task not found');
    }
    return serializeTask(task);
  }

  static async createTask(userId: string, input: CreateTaskInput): Promise<TaskDto> {
    // Cross-user relationship validation: Project
    if (input.projectId) {
      const proj = await db.project.findFirst({ where: { id: input.projectId, userId } });
      if (!proj) {
        throw ServiceError.badRequest('Project not found or belongs to another user', [
          { field: 'projectId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_PROJECT_NOT_FOUND' },
        ]);
      }
    }

    // Cross-user relationship validation: Goal
    if (input.goalId) {
      const goal = await db.goal.findFirst({ where: { id: input.goalId, userId } });
      if (!goal) {
        throw ServiceError.badRequest('Goal not found or belongs to another user', [
          { field: 'goalId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_GOAL_NOT_FOUND' },
        ]);
      }
    }

    // Cross-user relationship validation: Parent Task
    if (input.parentTaskId) {
      const parent = await db.task.findFirst({ where: { id: input.parentTaskId, userId } });
      if (!parent) {
        throw ServiceError.badRequest('Parent task not found or belongs to another user', [
          { field: 'parentTaskId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_PARENT_TASK_NOT_FOUND' },
        ]);
      }
    }

    await assertOwnedLink(userId, 'area', input.areaId);

    const created = await db.task.create({
      data: {
        userId,
        title: input.title,
        description: input.description ?? null,
        priority: input.priority ?? 'P3_MEDIUM',
        status: input.status ?? 'TODO',
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        dueTime: input.dueTime ?? null,
        timezone: input.timezone ?? null,
        projectId: input.projectId ?? null,
        goalId: input.goalId ?? null,
        areaId: input.areaId ?? null,
        inboxAt: input.inInbox ? new Date() : null,
        parentTaskId: input.parentTaskId ?? null,
        recurrenceRule: input.recurrenceRule ? (input.recurrenceRule as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
        isPinnedForToday: input.isPinnedForToday ?? false,
        estimatedMinutes: input.estimatedMinutes ?? null,
        checklist: input.checklist && input.checklist.length > 0
          ? {
              create: input.checklist.map((item, index) => ({
                title: item.title,
                isCompleted: item.isCompleted ?? false,
                order: item.order ?? index,
              })),
            }
          : undefined,
      },
      include: taskInclude,
    });

    return serializeTask(created);
  }

  static async updateTask(userId: string, id: string, input: UpdateTaskInput): Promise<TaskDto> {
    const existing = await db.task.findFirst({
      where: { id, userId },
      include: { checklist: true },
    });
    if (!existing) {
      throw ServiceError.notFound('Task not found');
    }

    if (input.projectId && input.projectId !== existing.projectId) {
      const proj = await db.project.findFirst({ where: { id: input.projectId, userId } });
      if (!proj) {
        throw ServiceError.badRequest('Project not found or belongs to another user', [
          { field: 'projectId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_PROJECT_NOT_FOUND' },
        ]);
      }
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

    const taskData = {
        ...(input.title !== undefined && { title: input.title }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.priority !== undefined && { priority: input.priority }),
        ...(input.status !== undefined && { status: input.status }),
        ...(input.dueDate !== undefined && { dueDate: input.dueDate ? new Date(input.dueDate) : null }),
        ...(input.dueTime !== undefined && { dueTime: input.dueTime }),
        ...(input.timezone !== undefined && { timezone: input.timezone }),
        ...(input.projectId !== undefined && { projectId: input.projectId }),
        ...(input.goalId !== undefined && { goalId: input.goalId }),
        ...(input.areaId !== undefined && { areaId: input.areaId }),
        ...(input.inInbox !== undefined && { inboxAt: input.inInbox ? (existing.inboxAt ?? new Date()) : null }),
        ...(input.recurrenceRule !== undefined && {
          recurrenceRule: input.recurrenceRule
            ? (input.recurrenceRule as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        }),
        ...(input.isPinnedForToday !== undefined && { isPinnedForToday: input.isPinnedForToday }),
        ...(input.estimatedMinutes !== undefined && { estimatedMinutes: input.estimatedMinutes }),
    };

    // Checklist edits used to be silently dropped: only createTask ever wrote
    // checklist rows. Reconcile the submitted list inside one transaction so a
    // ticked subtask survives the save and removed rows disappear.
    const updated = await db.$transaction(async (tx) => {
      await tx.task.update({ where: { id }, data: taskData });

      // Ledger of due-date moves: the weekly review counts pushes as slips, so
      // "this keeps slipping" stays answerable for one-off tasks too.
      if (input.dueDate !== undefined) {
        const previousDue = existing.dueDate ? existing.dueDate.toISOString().slice(0, 10) : null;
        const nextDue = input.dueDate ?? null;
        if (previousDue !== nextDue) {
          await tx.taskDueDateChange.create({
            data: {
              userId,
              taskId: id,
              fromDueDate: previousDue ? new Date(`${previousDue}T00:00:00.000Z`) : null,
              toDueDate: nextDue ? new Date(`${nextDue}T00:00:00.000Z`) : null,
            },
          });
        }
      }

      if (input.checklist !== undefined) {
        const existingIds = new Set(existing.checklist.map((item) => item.id));
        const keptIds: string[] = [];

        for (const [index, item] of input.checklist.entries()) {
          const order = item.order ?? index;
          if (item.id && existingIds.has(item.id)) {
            await tx.checklistItem.update({
              where: { id: item.id },
              data: {
                title: item.title,
                isCompleted: item.isCompleted ?? false,
                order,
              },
            });
            keptIds.push(item.id);
          } else {
            const created = await tx.checklistItem.create({
              data: {
                taskId: id,
                title: item.title,
                isCompleted: item.isCompleted ?? false,
                order,
              },
            });
            keptIds.push(created.id);
          }
        }

        const removedIds = existing.checklist
          .map((item) => item.id)
          .filter((itemId) => !keptIds.includes(itemId));
        if (removedIds.length > 0) {
          await tx.checklistItem.deleteMany({ where: { id: { in: removedIds }, taskId: id } });
        }
      }

      return tx.task.findUniqueOrThrow({ where: { id }, include: taskInclude });
    });

    return serializeTask(updated);
  }

  static async updateChecklistItem(
    userId: string,
    taskId: string,
    itemId: string,
    input: UpdateChecklistItemInput
  ): Promise<TaskDto> {
    const task = await db.task.findFirst({ where: { id: taskId, userId }, select: { id: true } });
    if (!task) {
      throw ServiceError.notFound('Task not found');
    }

    const item = await db.checklistItem.findFirst({ where: { id: itemId, taskId } });
    if (!item) {
      throw ServiceError.notFound('Checklist item not found');
    }

    await db.checklistItem.update({
      where: { id: itemId },
      data: {
        ...(input.title !== undefined && { title: input.title }),
        ...(input.isCompleted !== undefined && { isCompleted: input.isCompleted }),
        ...(input.order !== undefined && { order: input.order }),
      },
    });

    return this.getTask(userId, taskId);
  }

  static async deleteTask(userId: string, id: string): Promise<void> {
    const existing = await db.task.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Task not found');
    }

    // Non-destructive note detachment hook (FR-NOTE-002, ADR 0001 §8.1)
    // Update attached notes with detachment audit metadata before task deletion
    await db.note.updateMany({
      where: { taskId: id, userId },
      data: {
        detachedParentTitle: existing.title,
        detachedParentType: 'TASK',
        detachedAt: new Date(),
        taskId: null,
      },
    });

    await db.task.delete({ where: { id } });
  }

  /**
   * Completes a task and generates the next scheduled instance if the task is recurring (FR-TASK-006, FR-TASK-007).
   */
  static async completeTask(
    userId: string,
    id: string
  ): Promise<{ completedTask: TaskDto; nextTask: TaskDto | null }> {
    const task = await db.task.findFirst({
      where: { id, userId },
      include: { checklist: true },
    });
    if (!task) {
      throw ServiceError.notFound('Task not found');
    }

    const now = new Date();

    // Mark current task as DONE
    const completedTaskRecord = await db.task.update({
      where: { id },
      data: {
        status: 'DONE',
        completedAt: now,
      },
      include: taskInclude,
    });

    let nextTaskDto: TaskDto | null = null;

    // Determine recurrence template and rule
    const templateId = task.parentTaskId ?? task.id;
    let rule: TaskRecurrenceRule | null = task.recurrenceRule as TaskRecurrenceRule | null;

    if (!rule && task.parentTaskId) {
      const parent = await db.task.findFirst({ where: { id: task.parentTaskId, userId } });
      if (parent?.recurrenceRule) {
        rule = parent.recurrenceRule as unknown as TaskRecurrenceRule;
      }
    }

    if (rule && task.dueDate) {
      const nextDate = calculateNextOccurrence(task.dueDate, rule, now);

      if (nextDate) {
        // Prevent duplicate generation: Check if an instance already exists for this (templateId, nextDate)
        const existingInstance = await db.task.findFirst({
          where: {
            parentTaskId: templateId,
            dueDate: nextDate,
          },
        });

        if (!existingInstance) {
          const nextTaskRecord = await db.task.create({
            data: {
              userId,
              title: task.title,
              description: task.description,
              priority: task.priority,
              status: 'TODO',
              dueDate: nextDate,
              dueTime: task.dueTime,
              timezone: task.timezone,
              projectId: task.projectId,
              goalId: task.goalId,
              areaId: task.areaId,
              parentTaskId: templateId,
              isPinnedForToday: false,
              checklist: task.checklist.length > 0
                ? {
                    create: task.checklist.map((c) => ({
                      title: c.title,
                      isCompleted: false,
                      order: c.order,
                    })),
                  }
                : undefined,
            },
            include: taskInclude,
          });

          nextTaskDto = serializeTask(nextTaskRecord);
        }
      }
    }

    return {
      completedTask: serializeTask(completedTaskRecord),
      nextTask: nextTaskDto,
    };
  }
}
