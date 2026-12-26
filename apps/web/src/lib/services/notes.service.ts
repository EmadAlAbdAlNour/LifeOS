// Life OS — Notes & Relational Knowledge Service Layer
// Standards: FR-NOTE-001 through FR-NOTE-006, NFR-SEC-003, ADR 0001 §8.1

import {
  type CreateNoteInput,
  type NoteDto,
  type NoteParentType,
  type NoteQueryFilter,
  type UpdateNoteInput,
} from '@lifeos/contracts';
import { db, Prisma, type Note } from '@lifeos/database';
import { parsePagination, ServiceError } from './base.service';
import { areaSelect, areaWhere, assertOwnedLink, serializeArea } from './connected.shared';

type NoteRelations = {
  area?: { id: string; name: string; colorTag: string | null; iconTag: string | null } | null;
  task?: { id: string; title: string } | null;
  project?: { id: string; name: string } | null;
  goal?: { id: string; title: string } | null;
  habitDefinition?: { id: string; title: string } | null;
};
const noteInclude = {
  area: areaSelect,
  task: { select: { id: true, title: true } },
  project: { select: { id: true, name: true } },
  goal: { select: { id: true, title: true } },
  habitDefinition: { select: { id: true, title: true } },
};
function serializeNote(n: Note & NoteRelations): NoteDto {
  const parent = n.task ? { type: 'TASK' as const, id: n.task.id, title: n.task.title }
    : n.project ? { type: 'PROJECT' as const, id: n.project.id, title: n.project.name }
    : n.goal ? { type: 'GOAL' as const, id: n.goal.id, title: n.goal.title }
    : n.habitDefinition ? { type: 'HABIT' as const, id: n.habitDefinition.id, title: n.habitDefinition.title }
    : null;
  return {
    id: n.id,
    userId: n.userId,
    title: n.title,
    content: n.content,
    tags: n.tags ?? [],
    taskId: n.taskId ?? null,
    projectId: n.projectId ?? null,
    goalId: n.goalId ?? null,
    habitDefinitionId: n.habitDefinitionId ?? null,
    areaId: n.areaId ?? null,
    area: serializeArea(n.area),
    parent,
    inboxAt: n.inboxAt ? n.inboxAt.toISOString() : null,
    detachedParentTitle: n.detachedParentTitle ?? null,
    detachedAt: n.detachedAt ? n.detachedAt.toISOString() : null,
    detachedParentType: (n.detachedParentType as NoteParentType) ?? null,
    isPinned: n.isPinned ?? false,
    isArchived: n.isArchived ?? false,
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
  };
}

export function formatNoteAsMarkdown(note: NoteDto): string {
  const frontmatter = [
    '---',
    `title: ${JSON.stringify(note.title)}`,
    `createdAt: "${note.createdAt}"`,
    `updatedAt: "${note.updatedAt}"`,
    `tags: [${(note.tags || []).map((t) => JSON.stringify(t)).join(', ')}]`,
    note.taskId ? `taskId: "${note.taskId}"` : null,
    note.projectId ? `projectId: "${note.projectId}"` : null,
    note.goalId ? `goalId: "${note.goalId}"` : null,
    note.habitDefinitionId ? `habitDefinitionId: "${note.habitDefinitionId}"` : null,
    note.detachedParentTitle ? `detachedParentTitle: ${JSON.stringify(note.detachedParentTitle)}` : null,
    note.detachedParentType ? `detachedParentType: "${note.detachedParentType}"` : null,
    '---',
    '',
    note.content || '',
  ]
    .filter((line) => line !== null)
    .join('\n');

  return frontmatter;
}

export class NotesService {
  static async listNotes(
    userId: string,
    filter?: NoteQueryFilter
  ): Promise<{ items: NoteDto[]; total: number; page: number; limit: number; hasMore: boolean }> {
    const { page, limit, skip, take } = parsePagination(filter);

    const where: Prisma.NoteWhereInput = {
      userId,
      ...(filter?.isArchived !== undefined
        ? { isArchived: filter.isArchived }
        : { isArchived: false }),
      ...(filter?.isPinned !== undefined ? { isPinned: filter.isPinned } : {}),
      ...(filter?.taskId ? { taskId: filter.taskId } : {}),
      ...(filter?.projectId ? { projectId: filter.projectId } : {}),
      ...(filter?.goalId ? { goalId: filter.goalId } : {}),
      ...(filter?.habitDefinitionId ? { habitDefinitionId: filter.habitDefinitionId } : {}),
      ...(filter?.tag ? { tags: { has: filter.tag } } : {}),
      ...areaWhere(filter?.areaId),
      ...(filter?.inInbox !== undefined ? { inboxAt: filter.inInbox ? { not: null } : null } : {}),
      ...(filter?.unlinkedOnly
        ? {
            taskId: null,
            projectId: null,
            goalId: null,
            habitDefinitionId: null,
          }
        : {}),
      ...(filter?.search
        ? {
            OR: [
              { title: { contains: filter.search, mode: 'insensitive' } },
              { content: { contains: filter.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.note.findMany({
        where,
        include: noteInclude,
        orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
        skip,
        take,
      }),
      db.note.count({ where }),
    ]);

    return {
      items: items.map(serializeNote),
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  static async getNote(userId: string, id: string): Promise<NoteDto> {
    const note = await db.note.findFirst({ where: { id, userId }, include: noteInclude });
    if (!note) {
      throw ServiceError.notFound('Note not found');
    }
    return serializeNote(note);
  }

  static async createNote(userId: string, input: CreateNoteInput): Promise<NoteDto> {
    // Cross-user relationship validation for parent entity
    if (input.taskId) {
      const task = await db.task.findFirst({ where: { id: input.taskId, userId } });
      if (!task) {
        throw ServiceError.badRequest('Referenced task not found or belongs to another user', [
          { field: 'taskId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_TASK_NOT_FOUND' },
        ]);
      }
    }
    if (input.projectId) {
      const proj = await db.project.findFirst({ where: { id: input.projectId, userId } });
      if (!proj) {
        throw ServiceError.badRequest('Referenced project not found or belongs to another user', [
          { field: 'projectId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_PROJECT_NOT_FOUND' },
        ]);
      }
    }
    if (input.goalId) {
      const goal = await db.goal.findFirst({ where: { id: input.goalId, userId } });
      if (!goal) {
        throw ServiceError.badRequest('Referenced goal not found or belongs to another user', [
          { field: 'goalId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_GOAL_NOT_FOUND' },
        ]);
      }
    }
    if (input.habitDefinitionId) {
      const habit = await db.habitDefinition.findFirst({ where: { id: input.habitDefinitionId, userId } });
      if (!habit) {
        throw ServiceError.badRequest('Referenced habit not found or belongs to another user', [
          { field: 'habitDefinitionId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_HABIT_NOT_FOUND' },
        ]);
      }
    }

    const parentCount = [input.taskId, input.projectId, input.goalId, input.habitDefinitionId].filter(Boolean).length;
    if (parentCount > 1) {
      throw ServiceError.badRequest('A note can have only one parent', [
        { field: 'parentType', code: 'VALIDATION_NOTE_PARENT_TYPE_MISMATCH', messageKey: 'VALIDATION_NOTE_PARENT_TYPE_MISMATCH' },
      ]);
    }
    await assertOwnedLink(userId, 'area', input.areaId);

    const created = await db.note.create({
      data: {
        userId,
        title: input.title,
        content: input.content ?? '',
        tags: input.tags ? [...input.tags] : [],
        taskId: input.taskId ?? null,
        projectId: input.projectId ?? null,
        goalId: input.goalId ?? null,
        habitDefinitionId: input.habitDefinitionId ?? null,
        areaId: input.areaId ?? null,
        inboxAt: input.inInbox ? new Date() : null,
        isPinned: input.isPinned ?? false,
      },
      include: noteInclude,
    });

    return serializeNote(created);
  }

  static async updateNote(userId: string, id: string, input: UpdateNoteInput): Promise<NoteDto> {
    const existing = await db.note.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Note not found');
    }

    if (input.taskId && input.taskId !== existing.taskId) {
      const task = await db.task.findFirst({ where: { id: input.taskId, userId } });
      if (!task) {
        throw ServiceError.badRequest('Referenced task not found or belongs to another user', [
          { field: 'taskId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_TASK_NOT_FOUND' },
        ]);
      }
    }
    if (input.projectId && input.projectId !== existing.projectId) {
      const proj = await db.project.findFirst({ where: { id: input.projectId, userId } });
      if (!proj) {
        throw ServiceError.badRequest('Referenced project not found or belongs to another user', [
          { field: 'projectId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_PROJECT_NOT_FOUND' },
        ]);
      }
    }
    if (input.goalId && input.goalId !== existing.goalId) {
      const goal = await db.goal.findFirst({ where: { id: input.goalId, userId } });
      if (!goal) {
        throw ServiceError.badRequest('Referenced goal not found or belongs to another user', [
          { field: 'goalId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_GOAL_NOT_FOUND' },
        ]);
      }
    }
    if (input.habitDefinitionId && input.habitDefinitionId !== existing.habitDefinitionId) {
      const habit = await db.habitDefinition.findFirst({ where: { id: input.habitDefinitionId, userId } });
      if (!habit) {
        throw ServiceError.badRequest('Referenced habit not found or belongs to another user', [
          { field: 'habitDefinitionId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_HABIT_NOT_FOUND' },
        ]);
      }
    }

    const mergedParents = [
      input.taskId !== undefined ? input.taskId : existing.taskId,
      input.projectId !== undefined ? input.projectId : existing.projectId,
      input.goalId !== undefined ? input.goalId : existing.goalId,
      input.habitDefinitionId !== undefined ? input.habitDefinitionId : existing.habitDefinitionId,
    ].filter(Boolean).length;
    if (mergedParents > 1) {
      throw ServiceError.badRequest('A note can have only one parent', [
        { field: 'parentType', code: 'VALIDATION_NOTE_PARENT_TYPE_MISMATCH', messageKey: 'VALIDATION_NOTE_PARENT_TYPE_MISMATCH' },
      ]);
    }
    if (input.areaId && input.areaId !== existing.areaId) await assertOwnedLink(userId, 'area', input.areaId);

    const updated = await db.note.update({
      where: { id },
      data: {
        title: input.title ?? existing.title,
        content: input.content !== undefined ? input.content : existing.content,
        tags: input.tags !== undefined ? [...input.tags] : existing.tags,
        taskId: input.taskId !== undefined ? input.taskId : existing.taskId,
        projectId: input.projectId !== undefined ? input.projectId : existing.projectId,
        goalId: input.goalId !== undefined ? input.goalId : existing.goalId,
        habitDefinitionId: input.habitDefinitionId !== undefined ? input.habitDefinitionId : existing.habitDefinitionId,
        areaId: input.areaId !== undefined ? input.areaId : existing.areaId,
        inboxAt: input.inInbox !== undefined ? (input.inInbox ? (existing.inboxAt ?? new Date()) : null) : existing.inboxAt,
        isPinned: input.isPinned !== undefined ? input.isPinned : existing.isPinned,
        isArchived: input.isArchived !== undefined ? input.isArchived : existing.isArchived,
      },
      include: noteInclude,
    });

    return serializeNote(updated);
  }

  static async deleteNote(userId: string, id: string): Promise<void> {
    const existing = await db.note.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Note not found');
    }
    await db.note.delete({ where: { id } });
  }

  static async exportSingleNoteMarkdown(userId: string, id: string): Promise<{ filename: string; content: string }> {
    const note = await this.getNote(userId, id);
    const sanitizedTitle = note.title.replace(/[^a-zA-Z0-9_\-\u0600-\u06FF]/g, '_').slice(0, 50);
    const filename = `${sanitizedTitle || 'note'}.md`;
    const markdown = formatNoteAsMarkdown(note);
    return { filename, content: markdown };
  }

  static async exportBatchNotes(userId: string, filter?: NoteQueryFilter): Promise<{ notes: Array<{ id: string; title: string; filename: string; markdown: string }> }> {
    const items: NoteDto[] = [];
    for (let page = 1; ; page++) {
      const batch = await this.listNotes(userId, { ...filter, page, limit: 100 });
      items.push(...batch.items);
      if (!batch.hasMore) break;
    }
    return {
      notes: items.map((note) => {
        const sanitizedTitle = note.title.replace(/[^a-zA-Z0-9_\-\u0600-\u06FF]/g, '_').slice(0, 50);
        return {
          id: note.id,
          title: note.title,
          filename: `${sanitizedTitle || 'note'}.md`,
          markdown: formatNoteAsMarkdown(note),
        };
      }),
    };
  }
}
