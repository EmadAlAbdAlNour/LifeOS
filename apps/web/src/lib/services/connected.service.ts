// Life OS — Connected System service: Life Areas, Related Items, Universal
// Inbox (explicit membership), Search v2, deterministic Organize rules,
// Calendar aggregation, EntityPicker options. No AI anywhere here (ADR-0002):
// every suggestion is a transparent rule with a reason key, dismissible, and
// never auto-applied. All queries are userId-scoped; link targets are
// ownership-checked before any write.

import {
  normalizeSearchText,
  searchRank,
  type CalendarDto,
  type CalendarItemDto,
  type CreateLifeAreaInput,
  type DismissOrganizeInput,
  type EntityOptionsDto,
  type EntitySummary,
  type EntityType,
  type InboxDto,
  type LifeArea,
  type LifeAreaOverviewDto,
  type OrganizeRuleId,
  type OrganizeSuggestionDto,
  type OrganizeSuggestionsDto,
  type ProcessInboxInput,
  type RecentRecordsDto,
  type RelatedGroup,
  type RelatedItemsDto,
  type SearchV2ResponseDto,
  type UpdateLifeAreaInput,
} from '@lifeos/contracts';
import { db, Prisma } from '@lifeos/database';
import { parsePagination, ServiceError } from './base.service';
import { assertOwnedLink, decimalString, subtractDecimalStrings } from './connected.shared';

const DAY = 86400000;
const dateStr = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
const ageDays = (d: Date, now = new Date()) => Math.max(0, Math.floor((now.getTime() - d.getTime()) / DAY));

function serializeArea(a: {
  id: string; userId: string; name: string; colorTag: string | null; iconTag: string | null;
  sortOrder: number; archivedAt: Date | null; createdAt: Date; updatedAt: Date;
}): LifeArea {
  return {
    id: a.id, userId: a.userId, name: a.name, colorTag: a.colorTag, iconTag: a.iconTag,
    sortOrder: a.sortOrder,
    archivedAt: a.archivedAt ? a.archivedAt.toISOString() : null,
    createdAt: a.createdAt.toISOString(), updatedAt: a.updatedAt.toISOString(),
  };
}

const summary = (
  type: EntityType, id: string, title: string,
  meta?: string | null, context?: string | null
): EntitySummary => ({ type, id, title, meta: meta ?? null, context: context ?? null });

export class ConnectedService {
  // ---------------- Life Areas ----------------
  static async listAreas(userId: string, includeArchived = false): Promise<LifeArea[]> {
    const areas = await db.lifeArea.findMany({
      where: { userId, ...(includeArchived ? {} : { archivedAt: null }) },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const counts = await Promise.all(areas.map(async (a) => {
      const [tasks, projects, goals, habits, notes] = await Promise.all([
        db.task.count({ where: { userId, areaId: a.id } }),
        db.project.count({ where: { userId, areaId: a.id } }),
        db.goal.count({ where: { userId, areaId: a.id } }),
        db.habitDefinition.count({ where: { userId, areaId: a.id } }),
        db.note.count({ where: { userId, areaId: a.id } }),
      ]);
      return { tasks, projects, goals, habits, notes };
    }));
    return areas.map((a, i) => ({ ...serializeArea(a), counts: counts[i] }));
  }

  private static async assertAreaNameFree(userId: string, name: string, excludeId?: string) {
    const existing = await db.lifeArea.findMany({
      where: { userId, archivedAt: null, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { name: true },
    });
    if (existing.some((a) => normalizeSearchText(a.name) === normalizeSearchText(name))) {
      throw ServiceError.conflict('An active life area with this name already exists');
    }
  }

  static async getArea(userId: string, id: string): Promise<LifeArea> {
    const area = await db.lifeArea.findFirst({ where: { id, userId } });
    if (!area) throw ServiceError.notFound('Life area not found');
    return serializeArea(area);
  }

  static async createArea(userId: string, input: CreateLifeAreaInput): Promise<LifeArea> {
    await this.assertAreaNameFree(userId, input.name);
    const max = await db.lifeArea.aggregate({ where: { userId }, _max: { sortOrder: true } });
    const area = await db.lifeArea.create({
      data: {
        userId, name: input.name.trim(),
        colorTag: input.colorTag ?? null, iconTag: input.iconTag ?? null,
        sortOrder: input.sortOrder ?? ((max._max.sortOrder ?? -1) + 1),
      },
    });
    return serializeArea(area);
  }

  static async updateArea(userId: string, id: string, input: UpdateLifeAreaInput): Promise<LifeArea> {
    const existing = await db.lifeArea.findFirst({ where: { id, userId } });
    if (!existing) throw ServiceError.notFound('Life area not found');
    if (input.name && normalizeSearchText(input.name) !== normalizeSearchText(existing.name)) {
      await this.assertAreaNameFree(userId, input.name, id);
    }
    const area = await db.lifeArea.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name.trim() }),
        ...(input.colorTag !== undefined && { colorTag: input.colorTag }),
        ...(input.iconTag !== undefined && { iconTag: input.iconTag }),
        ...(input.sortOrder !== undefined && { sortOrder: input.sortOrder }),
        ...(input.archived !== undefined && { archivedAt: input.archived ? (existing.archivedAt ?? new Date()) : null }),
      },
    });
    return serializeArea(area);
  }

  /** Default: archive (records untouched). hard=true deletes; assignments SetNull. */
  static async deleteArea(userId: string, id: string, hard = false): Promise<{ archived: boolean }> {
    const existing = await db.lifeArea.findFirst({ where: { id, userId } });
    if (!existing) throw ServiceError.notFound('Life area not found');
    if (hard) {
      await db.lifeArea.delete({ where: { id } });
      return { archived: false };
    }
    await db.lifeArea.update({ where: { id }, data: { archivedAt: existing.archivedAt ?? new Date() } });
    return { archived: true };
  }

  static async areaOverview(userId: string, id: string, today: string): Promise<LifeAreaOverviewDto> {
    const area = await db.lifeArea.findFirst({ where: { id, userId } });
    if (!area) throw ServiceError.notFound('Life area not found');
    const [tasks, projects, goals, habits, notes, todayTasks, activeGoals, activeProjects, recentNotes, habitRows] =
      await Promise.all([
        db.task.count({ where: { userId, areaId: id } }),
        db.project.count({ where: { userId, areaId: id } }),
        db.goal.count({ where: { userId, areaId: id } }),
        db.habitDefinition.count({ where: { userId, areaId: id } }),
        db.note.count({ where: { userId, areaId: id } }),
        db.task.findMany({
          where: {
            userId, status: { in: ['TODO', 'IN_PROGRESS'] },
            OR: [{ areaId: id }, { project: { areaId: id } }],
            dueDate: { lte: new Date(`${today}T00:00:00.000Z`) },
          },
          select: { id: true, title: true, status: true, dueDate: true, areaId: true },
          orderBy: { dueDate: 'asc' }, take: 10,
        }),
        db.goal.findMany({ where: { userId, areaId: id, status: 'ACTIVE' }, select: { id: true, title: true, targetDate: true }, take: 10 }),
        db.project.findMany({ where: { userId, areaId: id, status: 'ACTIVE' }, select: { id: true, name: true, targetDate: true }, take: 10 }),
        db.note.findMany({ where: { userId, areaId: id, isArchived: false }, select: { id: true, title: true, updatedAt: true }, orderBy: { updatedAt: 'desc' }, take: 10 }),
        db.habitDefinition.findMany({ where: { userId, areaId: id, isArchived: false }, select: { id: true, title: true, isPaused: true }, take: 10 }),
      ]);
    return {
      area: serializeArea(area),
      counts: { tasks, projects, goals, habits, notes },
      todayTasks: todayTasks.map((t) => summary('task', t.id, t.title, t.status, t.areaId === id ? null : 'inherited')),
      activeGoals: activeGoals.map((g) => summary('goal', g.id, g.title, dateStr(g.targetDate))),
      activeProjects: activeProjects.map((p) => summary('project', p.id, p.name, dateStr(p.targetDate))),
      recentNotes: recentNotes.map((n) => summary('note', n.id, n.title, dateStr(n.updatedAt))),
      habits: habitRows.map((h) => summary('habit', h.id, h.title, h.isPaused ? 'PAUSED' : 'ACTIVE')),
    };
  }

  // ---------------- Related Items ----------------
  static async related(userId: string, type: EntityType, id: string, limit = 10): Promise<RelatedItemsDto> {
    const cap = Math.min(50, Math.max(1, limit));
    const groups: RelatedGroup[] = [];
    const group = (key: string, count: number, items: EntitySummary[]) => {
      groups.push({ key, count, items: items.slice(0, cap) });
    };
    const notFound = () => { throw ServiceError.notFound('Record not found'); };

    if (type === 'goal') {
      const goal = await db.goal.findFirst({ where: { id, userId }, include: { area: true } });
      if (!goal) notFound();
      const [projects, tasks, habits, notes, savings, milestones] = await Promise.all([
        db.project.findMany({ where: { userId, goalId: id }, select: { id: true, name: true, status: true }, take: cap }),
        db.task.findMany({
          where: { userId, OR: [{ goalId: id }, { project: { goalId: id } }] },
          select: { id: true, title: true, status: true, goalId: true, project: { select: { name: true } } }, take: cap,
        }),
        db.habitDefinition.findMany({ where: { userId, goalId: id }, select: { id: true, title: true, isArchived: true }, take: cap }),
        db.note.findMany({ where: { userId, goalId: id, isArchived: false }, select: { id: true, title: true, updatedAt: true }, take: cap }),
        db.savingsTarget.findMany({ where: { userId, goalId: id }, select: { id: true, title: true, currency: true, currentAmount: true, targetAmount: true }, take: cap }),
        db.goalMilestone.findMany({ where: { goalId: id }, orderBy: { order: 'asc' }, take: cap }),
      ]);
      const [pc, tc, hc, nc, sc] = await Promise.all([
        db.project.count({ where: { userId, goalId: id } }),
        db.task.count({ where: { userId, OR: [{ goalId: id }, { project: { goalId: id } }] } }),
        db.habitDefinition.count({ where: { userId, goalId: id } }),
        db.note.count({ where: { userId, goalId: id, isArchived: false } }),
        db.savingsTarget.count({ where: { userId, goalId: id } }),
      ]);
      group('projects', pc, projects.map((p) => summary('project', p.id, p.name, p.status)));
      group('tasks', tc, tasks.map((t) => summary('task', t.id, t.title, t.status, t.goalId === id ? null : t.project?.name)));
      group('habits', hc, habits.map((h) => summary('habit', h.id, h.title, h.isArchived ? 'ARCHIVED' : 'ACTIVE')));
      group('notes', nc, notes.map((n) => summary('note', n.id, n.title, dateStr(n.updatedAt))));
      group('savingsTargets', sc, savings.map((s) => summary('savingsTarget', s.id, s.title, `${s.currentAmount.toFixed(2)}/${s.targetAmount.toFixed(2)} ${s.currency}`)));
      group('milestones', milestones.length, milestones.map((m) => summary('milestone', m.id, m.title, m.isCompleted ? 'DONE' : dateStr(m.targetDate))));
      if (goal!.area) group('area', 1, [summary('area', goal!.area.id, goal!.area.name)]);
    } else if (type === 'project') {
      const project = await db.project.findFirst({ where: { id, userId }, include: { goal: true, area: true } });
      if (!project) notFound();
      const [tasks, milestones, notes, transactions] = await Promise.all([
        db.task.findMany({ where: { userId, projectId: id }, select: { id: true, title: true, status: true, dueDate: true }, orderBy: { dueDate: 'asc' }, take: cap }),
        db.projectMilestone.findMany({ where: { projectId: id }, orderBy: { order: 'asc' }, take: cap }),
        db.note.findMany({ where: { userId, projectId: id, isArchived: false }, select: { id: true, title: true, updatedAt: true }, take: cap }),
        db.transaction.findMany({ where: { userId, projectId: id }, select: { id: true, description: true, amount: true, currency: true, type: true, date: true }, orderBy: { date: 'desc' }, take: cap }),
      ]);
      const [tc, nc, xc] = await Promise.all([
        db.task.count({ where: { userId, projectId: id } }),
        db.note.count({ where: { userId, projectId: id, isArchived: false } }),
        db.transaction.count({ where: { userId, projectId: id } }),
      ]);
      if (project!.goal) group('goal', 1, [summary('goal', project!.goal.id, project!.goal.title)]);
      group('tasks', tc, tasks.map((t) => summary('task', t.id, t.title, t.status, dateStr(t.dueDate))));
      group('milestones', milestones.length, milestones.map((m) => summary('milestone', m.id, m.title, m.isCompleted ? 'DONE' : dateStr(m.targetDate))));
      group('notes', nc, notes.map((n) => summary('note', n.id, n.title, dateStr(n.updatedAt))));
      group('transactions', xc, transactions.map((t) => summary('transaction', t.id, t.description || t.type, `${t.amount.toFixed(2)} ${t.currency}`, dateStr(t.date))));
      if (project!.area) group('area', 1, [summary('area', project!.area.id, project!.area.name)]);
    } else if (type === 'habit') {
      const habit = await db.habitDefinition.findFirst({
        where: { id, userId },
        include: { goal: true, area: true, replacementHabit: { select: { id: true, title: true } } },
      });
      if (!habit) notFound();
      const [replaces, notes, records] = await Promise.all([
        db.habitDefinition.findMany({ where: { userId, replacementHabitId: id }, select: { id: true, title: true }, take: cap }),
        db.note.findMany({ where: { userId, habitDefinitionId: id, isArchived: false }, select: { id: true, title: true, updatedAt: true }, take: cap }),
        db.habitRecord.findMany({ where: { userId, habitDefinitionId: id }, orderBy: { timestamp: 'desc' }, take: cap }),
      ]);
      if (habit!.goal) group('goal', 1, [summary('goal', habit!.goal.id, habit!.goal.title)]);
      if (habit!.replacementHabit) group('replacement', 1, [summary('habit', habit!.replacementHabit.id, habit!.replacementHabit.title)]);
      group('replaces', replaces.length, replaces.map((h) => summary('habit', h.id, h.title)));
      group('notes', notes.length, notes.map((n) => summary('note', n.id, n.title, dateStr(n.updatedAt))));
      group('records', records.length, records.map((r) => summary('habit', habit!.id, r.recordType, dateStr(r.timestamp))));
      if (habit!.area) group('area', 1, [summary('area', habit!.area.id, habit!.area.name)]);
    } else if (type === 'task') {
      const task = await db.task.findFirst({
        where: { id, userId },
        include: { project: true, goal: true, area: true, checklist: { orderBy: { order: 'asc' } } },
      });
      if (!task) notFound();
      const [notes, instances] = await Promise.all([
        db.note.findMany({ where: { userId, taskId: id, isArchived: false }, select: { id: true, title: true, updatedAt: true }, take: cap }),
        db.task.findMany({ where: { userId, parentTaskId: id }, select: { id: true, title: true, status: true, dueDate: true }, take: cap }),
      ]);
      if (task!.project) group('project', 1, [summary('project', task!.project.id, task!.project.name, task!.project.status)]);
      if (task!.goal) group('goal', 1, [summary('goal', task!.goal.id, task!.goal.title)]);
      group('checklist', task!.checklist.length, task!.checklist.map((c) => summary('checklistItem', c.id, c.title, c.isCompleted ? 'DONE' : 'TODO')));
      group('notes', notes.length, notes.map((n) => summary('note', n.id, n.title, dateStr(n.updatedAt))));
      if (instances.length) group('tasks', instances.length, instances.map((t) => summary('task', t.id, t.title, t.status, dateStr(t.dueDate))));
      if (task!.area) group('area', 1, [summary('area', task!.area.id, task!.area.name)]);
    } else if (type === 'note') {
      const note = await db.note.findFirst({
        where: { id, userId },
        include: { area: true, task: true, project: true, goal: true, habitDefinition: true },
      });
      if (!note) notFound();
      const parent = note!.task ? summary('task', note!.task.id, note!.task.title, note!.task.status)
        : note!.project ? summary('project', note!.project.id, note!.project.name, note!.project.status)
        : note!.goal ? summary('goal', note!.goal.id, note!.goal.title)
        : note!.habitDefinition ? summary('habit', note!.habitDefinition.id, note!.habitDefinition.title)
        : null;
      if (parent) group('parent', 1, [parent]);
      if (note!.area) group('area', 1, [summary('area', note!.area.id, note!.area.name)]);
    } else {
      notFound();
    }
    return { entityType: type, entityId: id, groups };
  }

  // ---------------- Universal Inbox (explicit membership) ----------------
  static async inbox(userId: string): Promise<InboxDto> {
    const [tasks, notes] = await Promise.all([
      db.task.findMany({
        where: { userId, inboxAt: { not: null }, status: { notIn: ['DONE', 'CANCELLED'] } },
        select: { id: true, title: true, status: true, createdAt: true, inboxAt: true },
        orderBy: { inboxAt: 'asc' }, take: 200,
      }),
      db.note.findMany({
        where: { userId, inboxAt: { not: null }, isArchived: false },
        select: { id: true, title: true, createdAt: true, inboxAt: true },
        orderBy: { inboxAt: 'asc' }, take: 200,
      }),
    ]);
    const items = [
      ...tasks.map((t) => ({ type: 'task' as const, id: t.id, title: t.title, createdAt: t.createdAt.toISOString(), inboxAt: t.inboxAt!.toISOString(), meta: t.status })),
      ...notes.map((n) => ({ type: 'note' as const, id: n.id, title: n.title, createdAt: n.createdAt.toISOString(), inboxAt: n.inboxAt!.toISOString(), meta: null })),
    ].sort((a, b) => a.inboxAt.localeCompare(b.inboxAt));
    return { count: items.length, items };
  }

  static async inboxCount(userId: string): Promise<number> {
    const [t, n] = await Promise.all([
      db.task.count({ where: { userId, inboxAt: { not: null }, status: { notIn: ['DONE', 'CANCELLED'] } } }),
      db.note.count({ where: { userId, inboxAt: { not: null }, isArchived: false } }),
    ]);
    return t + n;
  }

  /** An item leaves the inbox only through one of these explicit actions. */
  static async processInbox(userId: string, input: ProcessInboxInput): Promise<{ ok: true; convertedId?: string }> {
    const { entityType, entityId, action } = input;
    if (action === 'link') {
      await assertOwnedLink(userId, 'project', input.projectId);
      await assertOwnedLink(userId, 'goal', input.goalId);
      await assertOwnedLink(userId, 'area', input.areaId);
    }
    if (entityType === 'task') {
      const task = await db.task.findFirst({ where: { id: entityId, userId } });
      if (!task) throw ServiceError.notFound('Task not found');
      if (action === 'convert') {
        const note = await db.note.create({
          data: { userId, title: task.title, content: task.description ?? '', areaId: task.areaId },
        });
        await db.task.update({ where: { id: entityId }, data: { inboxAt: null, status: 'CANCELLED' } });
        return { ok: true, convertedId: note.id };
      }
      await db.task.update({
        where: { id: entityId },
        data: {
          inboxAt: null,
          ...(action === 'complete' && { status: 'DONE', completedAt: new Date() }),
          ...(action === 'archive' && { status: 'CANCELLED' }),
          ...(action === 'schedule' && input.dueDate && { dueDate: new Date(input.dueDate) }),
          ...(action === 'link' && {
            ...(input.projectId !== undefined && { projectId: input.projectId }),
            ...(input.goalId !== undefined && { goalId: input.goalId }),
            ...(input.areaId !== undefined && { areaId: input.areaId }),
          }),
        },
      });
      return { ok: true };
    }
    const note = await db.note.findFirst({ where: { id: entityId, userId } });
    if (!note) throw ServiceError.notFound('Note not found');
    if (action === 'convert') {
      const task = await db.task.create({
        data: { userId, title: note.title, description: note.content || null, areaId: note.areaId },
      });
      await db.note.update({ where: { id: entityId }, data: { inboxAt: null, isArchived: true } });
      return { ok: true, convertedId: task.id };
    }
    if (action === 'schedule' || action === 'complete') {
      // Notes have no due date/completion: schedule converts to a task first
      // is a product choice we do not make silently.
      throw ServiceError.badRequest(`Action ${action} is not supported for notes; convert to a task first`);
    }
    await db.note.update({
      where: { id: entityId },
      data: {
        inboxAt: null,
        ...(action === 'archive' && { isArchived: true }),
        ...(action === 'link' && {
          ...(input.areaId !== undefined && { areaId: input.areaId }),
          ...(input.projectId ? { projectId: input.projectId, taskId: null, goalId: null, habitDefinitionId: null } : {}),
          ...(input.goalId && !input.projectId ? { goalId: input.goalId, taskId: null, projectId: null, habitDefinitionId: null } : {}),
        }),
      },
    });
    return { ok: true };
  }

  // ---------------- Search v2 + recent + options ----------------
  static async search(userId: string, rawQuery: string, perType = 6): Promise<SearchV2ResponseDto> {
    const query = rawQuery.trim().slice(0, 80);
    if (query.length < 2) return { query, total: 0, groups: [], results: [] };
    const cap = Math.min(25, Math.max(1, perType));
    const contains = { contains: query, mode: 'insensitive' as const };
    // Fetch a bounded candidate set per type, then rank deterministically with
    // Arabic-aware normalization (prefix > substring > recency). Personal
    // scale: substring scans are acceptable; no external search service.
    const fetchCap = Math.max(cap * 4, 24);
    const [tasks, notes, projects, goals, habits, savings, categories] = await Promise.all([
      db.task.findMany({ where: { userId, OR: [{ title: contains }, { description: contains }] }, select: { id: true, title: true, status: true, priority: true, updatedAt: true, project: { select: { name: true } }, area: { select: { name: true } } }, orderBy: { updatedAt: 'desc' }, take: fetchCap }),
      db.note.findMany({ where: { userId, isArchived: false, OR: [{ title: contains }, { content: contains }, { tags: { has: query } }] }, select: { id: true, title: true, updatedAt: true, area: { select: { name: true } } }, orderBy: { updatedAt: 'desc' }, take: fetchCap }),
      db.project.findMany({ where: { userId, OR: [{ name: contains }, { description: contains }] }, select: { id: true, name: true, status: true, updatedAt: true, area: { select: { name: true } }, goal: { select: { title: true } } }, orderBy: { updatedAt: 'desc' }, take: fetchCap }),
      db.goal.findMany({ where: { userId, OR: [{ title: contains }, { description: contains }] }, select: { id: true, title: true, status: true, updatedAt: true, area: { select: { name: true } } }, orderBy: { updatedAt: 'desc' }, take: fetchCap }),
      db.habitDefinition.findMany({ where: { userId, OR: [{ title: contains }, { desiredOutcome: contains }] }, select: { id: true, title: true, isArchived: true, updatedAt: true, goal: { select: { title: true } }, area: { select: { name: true } } }, orderBy: { updatedAt: 'desc' }, take: fetchCap }),
      db.savingsTarget.findMany({ where: { userId, title: contains }, select: { id: true, title: true, currency: true, updatedAt: true, goal: { select: { title: true } } }, orderBy: { updatedAt: 'desc' }, take: fetchCap }),
      db.financeCategory.findMany({ where: { userId, name: contains }, select: { id: true, name: true, type: true, updatedAt: true }, orderBy: { updatedAt: 'desc' }, take: fetchCap }),
    ]);
    const rank = <T extends { updatedAt: Date }>(rows: T[], title: (r: T) => string) =>
      rows
        .map((r) => ({ r, rank: searchRank(title(r), query) }))
        .filter((x) => x.rank < 2 || normalizeSearchText(title(x.r)).includes(normalizeSearchText(query)))
        .sort((a, b) => a.rank - b.rank || b.r.updatedAt.getTime() - a.r.updatedAt.getTime())
        .slice(0, cap)
        .map((x) => x.r);
    const groups = [
      { type: 'task' as const, items: rank(tasks, (t) => t.title).map((t) => summary('task', t.id, t.title, t.status === 'DONE' ? 'DONE' : t.priority, t.project?.name ?? t.area?.name)) },
      { type: 'project' as const, items: rank(projects, (p) => p.name).map((p) => summary('project', p.id, p.name, p.status, p.goal?.title ?? p.area?.name)) },
      { type: 'goal' as const, items: rank(goals, (g) => g.title).map((g) => summary('goal', g.id, g.title, g.status, g.area?.name)) },
      { type: 'habit' as const, items: rank(habits, (h) => h.title).map((h) => summary('habit', h.id, h.title, h.isArchived ? 'ARCHIVED' : 'ACTIVE', h.goal?.title ?? h.area?.name)) },
      { type: 'note' as const, items: rank(notes, (n) => n.title).map((n) => summary('note', n.id, n.title, dateStr(n.updatedAt), n.area?.name)) },
      { type: 'savingsTarget' as const, items: rank(savings, (s) => s.title).map((s) => summary('savingsTarget', s.id, s.title, s.currency, s.goal?.title)) },
      { type: 'category' as const, items: rank(categories, (c) => c.name).map((c) => summary('category', c.id, c.name, c.type)) },
    ].filter((g) => g.items.length > 0);
    const results = groups.flatMap((g) => g.items);
    return { query, total: results.length, groups, results };
  }

  static async recent(userId: string, limit = 10): Promise<RecentRecordsDto> {
    const cap = Math.min(25, Math.max(1, limit));
    const [tasks, projects, goals, habits, notes] = await Promise.all([
      db.task.findMany({ where: { userId }, select: { id: true, title: true, status: true, updatedAt: true }, orderBy: { updatedAt: 'desc' }, take: cap }),
      db.project.findMany({ where: { userId }, select: { id: true, name: true, status: true, updatedAt: true }, orderBy: { updatedAt: 'desc' }, take: cap }),
      db.goal.findMany({ where: { userId }, select: { id: true, title: true, status: true, updatedAt: true }, orderBy: { updatedAt: 'desc' }, take: cap }),
      db.habitDefinition.findMany({ where: { userId, isArchived: false }, select: { id: true, title: true, updatedAt: true }, orderBy: { updatedAt: 'desc' }, take: cap }),
      db.note.findMany({ where: { userId, isArchived: false }, select: { id: true, title: true, updatedAt: true }, orderBy: { updatedAt: 'desc' }, take: cap }),
    ]);
    const items = [
      ...tasks.map((t) => ({ ...summary('task', t.id, t.title, t.status), _u: t.updatedAt })),
      ...projects.map((p) => ({ ...summary('project', p.id, p.name, p.status), _u: p.updatedAt })),
      ...goals.map((g) => ({ ...summary('goal', g.id, g.title, g.status), _u: g.updatedAt })),
      ...habits.map((h) => ({ ...summary('habit', h.id, h.title), _u: h.updatedAt })),
      ...notes.map((n) => ({ ...summary('note', n.id, n.title), _u: n.updatedAt })),
    ].sort((a, b) => b._u.getTime() - a._u.getTime()).slice(0, cap)
      .map(({ _u, ...rest }) => ({ ...rest, updatedAt: _u.toISOString() }));
    return { items };
  }

  static async entityOptions(
    userId: string, type: string, q?: string, page?: number, limit?: number
  ): Promise<EntityOptionsDto> {
    const p = parsePagination({ page, limit }, 20, 100);
    const contains = q?.trim() ? { contains: q.trim(), mode: 'insensitive' as const } : undefined;
    let items: { id: string; title: string; context?: string | null }[] = [];
    let total = 0;
    const run = async (
      count: () => Promise<number>,
      fetch: () => Promise<{ id: string; title: string; context?: string | null }[]>
    ) => { [total, items] = await Promise.all([count(), fetch()]); };

    if (type === 'project') {
      const where = { userId, status: { notIn: ['ARCHIVED', 'DROPPED'] }, ...(contains && { name: contains }) };
      await run(() => db.project.count({ where }), async () =>
        (await db.project.findMany({ where, select: { id: true, name: true, goal: { select: { title: true } }, area: { select: { name: true } } }, orderBy: { updatedAt: 'desc' }, skip: p.skip, take: p.take }))
          .map((r) => ({ id: r.id, title: r.name, context: r.goal?.title ?? r.area?.name ?? null })));
    } else if (type === 'goal') {
      const where = { userId, status: 'ACTIVE', ...(contains && { title: contains }) };
      await run(() => db.goal.count({ where }), async () =>
        (await db.goal.findMany({ where, select: { id: true, title: true, area: { select: { name: true } } }, orderBy: { updatedAt: 'desc' }, skip: p.skip, take: p.take }))
          .map((r) => ({ id: r.id, title: r.title, context: r.area?.name ?? null })));
    } else if (type === 'habit') {
      const where = { userId, isArchived: false, ...(contains && { title: contains }) };
      await run(() => db.habitDefinition.count({ where }), async () =>
        (await db.habitDefinition.findMany({ where, select: { id: true, title: true, goal: { select: { title: true } } }, orderBy: { updatedAt: 'desc' }, skip: p.skip, take: p.take }))
          .map((r) => ({ id: r.id, title: r.title, context: r.goal?.title ?? null })));
    } else if (type === 'task') {
      const where = { userId, status: { notIn: ['DONE', 'CANCELLED'] }, ...(contains && { title: contains }) };
      await run(() => db.task.count({ where }), async () =>
        (await db.task.findMany({ where, select: { id: true, title: true, project: { select: { name: true } } }, orderBy: { updatedAt: 'desc' }, skip: p.skip, take: p.take }))
          .map((r) => ({ id: r.id, title: r.title, context: r.project?.name ?? null })));
    } else if (type === 'note') {
      const where = { userId, isArchived: false, ...(contains && { title: contains }) };
      await run(() => db.note.count({ where }), async () =>
        (await db.note.findMany({ where, select: { id: true, title: true }, orderBy: { updatedAt: 'desc' }, skip: p.skip, take: p.take }))
          .map((r) => ({ id: r.id, title: r.title })));
    } else if (type === 'area') {
      const where = { userId, archivedAt: null, ...(contains && { name: contains }) };
      await run(() => db.lifeArea.count({ where }), async () =>
        (await db.lifeArea.findMany({ where, select: { id: true, name: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], skip: p.skip, take: p.take }))
          .map((r) => ({ id: r.id, title: r.name })));
    } else if (type === 'category') {
      const where = { userId, ...(contains && { name: contains }) };
      await run(() => db.financeCategory.count({ where }), async () =>
        (await db.financeCategory.findMany({ where, select: { id: true, name: true, type: true }, orderBy: { name: 'asc' }, skip: p.skip, take: p.take }))
          .map((r) => ({ id: r.id, title: r.name, context: r.type })));
    } else if (type === 'savingsTarget') {
      const where = { userId, ...(contains && { title: contains }) };
      await run(() => db.savingsTarget.count({ where }), async () =>
        (await db.savingsTarget.findMany({ where, select: { id: true, title: true, currency: true }, orderBy: { updatedAt: 'desc' }, skip: p.skip, take: p.take }))
          .map((r) => ({ id: r.id, title: r.title, context: r.currency })));
    } else {
      throw ServiceError.badRequest(`Unknown entity type: ${type}`);
    }
    return { items, total, page: p.page, limit: p.limit, hasMore: p.skip + items.length < total };
  }

  // ---------------- Organize (deterministic rules) ----------------
  static async organizeSuggestions(userId: string, now = new Date()): Promise<OrganizeSuggestionsDto> {
    const dismissals = await db.organizeDismissal.findMany({ where: { userId } });
    const dismissed = new Map(dismissals.map((d) => [`${d.ruleId}:${d.entityType}:${d.entityId}`, d.dismissedAt]));
    const out: OrganizeSuggestionDto[] = [];
    const push = (ruleId: OrganizeRuleId, entityType: EntityType, entityId: string, title: string, since: Date, updatedAt?: Date) => {
      const dismissedAt = dismissed.get(`${ruleId}:${entityType}:${entityId}`);
      // Dismissal is permanent unless the entity materially changed after it.
      if (dismissedAt && (!updatedAt || updatedAt <= dismissedAt)) return;
      out.push({ ruleId, entityType, entityId, title, ageDays: ageDays(since, now), reasonKey: `organize.reason.${ruleId}` });
    };
    const daysAgo = (n: number) => new Date(now.getTime() - n * DAY);

    const [areaCount, habitGoalLinks] = await Promise.all([
      db.lifeArea.count({ where: { userId, archivedAt: null } }),
      db.habitDefinition.count({ where: { userId, goalId: { not: null } } }),
    ]);

    const [staleTasks, projectsNoGoal, goals, habitsNoGoal, oldNotes, staleInboxTasks, staleInboxNotes, overdueMilestones, categories, savings] =
      await Promise.all([
        db.task.findMany({ where: { userId, status: { in: ['TODO', 'IN_PROGRESS'] }, projectId: null, goalId: null, areaId: null, createdAt: { lt: daysAgo(7) } }, select: { id: true, title: true, createdAt: true, updatedAt: true }, take: 20 }),
        db.project.findMany({ where: { userId, status: 'ACTIVE', goalId: null }, select: { id: true, name: true, createdAt: true, updatedAt: true, _count: { select: { tasks: true } } }, take: 50 }),
        db.goal.findMany({
          where: { userId, status: 'ACTIVE' },
          select: {
            id: true, title: true, createdAt: true, updatedAt: true, areaId: true,
            _count: { select: { projects: true, tasks: true, habitDefinitions: true, savingsTargets: true } },
          }, take: 100,
        }),
        habitGoalLinks > 0
          ? db.habitDefinition.findMany({ where: { userId, isArchived: false, goalId: null }, select: { id: true, title: true, createdAt: true, updatedAt: true }, take: 20 })
          : Promise.resolve([]),
        db.note.findMany({ where: { userId, isArchived: false, isPinned: false, taskId: null, projectId: null, goalId: null, habitDefinitionId: null, createdAt: { lt: daysAgo(30) } }, select: { id: true, title: true, createdAt: true, updatedAt: true }, take: 20 }),
        db.task.count({ where: { userId, inboxAt: { lt: daysAgo(7) }, status: { notIn: ['DONE', 'CANCELLED'] } } }),
        db.note.count({ where: { userId, inboxAt: { lt: daysAgo(7) }, isArchived: false } }),
        db.goalMilestone.findMany({ where: { isCompleted: false, targetDate: { lt: now }, goal: { userId, status: 'ACTIVE' } }, select: { id: true, title: true, targetDate: true, goalId: true }, take: 20 }),
        db.financeCategory.findMany({ where: { userId }, select: { id: true, name: true, type: true, createdAt: true, updatedAt: true } }),
        db.savingsTarget.findMany({ where: { userId, updatedAt: { lt: daysAgo(60) }, targetDate: { gte: now, lte: new Date(now.getTime() + 90 * DAY) } }, select: { id: true, title: true, createdAt: true, updatedAt: true }, take: 20 }),
      ]);

    staleTasks.forEach((t) => push('task-no-context', 'task', t.id, t.title, t.createdAt, t.updatedAt));
    projectsNoGoal.filter((p) => p._count.tasks >= 3)
      .forEach((p) => push('project-no-goal', 'project', p.id, p.name, p.createdAt, p.updatedAt));
    for (const g of goals) {
      const support = g._count.projects + g._count.tasks + g._count.habitDefinitions + g._count.savingsTargets;
      if (support === 0) push('goal-no-support', 'goal', g.id, g.title, g.createdAt, g.updatedAt);
      if (ageDays(g.updatedAt, now) >= 30) push('goal-inactive', 'goal', g.id, g.title, g.updatedAt, g.updatedAt);
      if (areaCount > 0 && !g.areaId) push('record-no-area', 'goal', g.id, g.title, g.createdAt, g.updatedAt);
    }
    if (areaCount > 0) {
      const projectsNoArea = await db.project.findMany({
        where: { userId, status: 'ACTIVE', areaId: null },
        select: { id: true, name: true, createdAt: true, updatedAt: true }, take: 20,
      });
      projectsNoArea.forEach((p) => push('record-no-area', 'project', p.id, p.name, p.createdAt, p.updatedAt));
    }
    habitsNoGoal.forEach((h) => push('habit-no-goal', 'habit', h.id, h.title, h.createdAt, h.updatedAt));
    oldNotes.forEach((n) => push('note-unlinked-old', 'note', n.id, n.title, n.createdAt, n.updatedAt));
    const staleInbox = staleInboxTasks + staleInboxNotes;
    if (staleInbox > 0) {
      out.push({ ruleId: 'inbox-stale', entityType: 'task', entityId: 'inbox', title: String(staleInbox), ageDays: 7, reasonKey: 'organize.reason.inbox-stale' });
    }
    overdueMilestones.forEach((m) => push('milestone-overdue', 'goal', m.goalId, m.title, m.targetDate ?? now));
    savings.forEach((s) => push('savings-stale', 'savingsTarget', s.id, s.title, s.updatedAt, s.updatedAt));

    // Exact normalized duplicates (never auto-merge).
    const dupCheck = async (
      ruleId: OrganizeRuleId, entityType: EntityType,
      rows: { id: string; title: string; createdAt: Date; updatedAt: Date }[]
    ) => {
      const seen = new Map<string, typeof rows[number]>();
      for (const row of rows) {
        const key = normalizeSearchText(row.title);
        if (!key) continue;
        if (seen.has(key)) push(ruleId, entityType, row.id, row.title, row.createdAt, row.updatedAt);
        else seen.set(key, row);
      }
    };
    const [dupTasks, dupProjects, dupGoals, dupNotes] = await Promise.all([
      db.task.findMany({ where: { userId, status: { notIn: ['DONE', 'CANCELLED'] } }, select: { id: true, title: true, createdAt: true, updatedAt: true }, take: 500 }),
      db.project.findMany({ where: { userId, status: { notIn: ['ARCHIVED', 'DROPPED'] } }, select: { id: true, name: true, createdAt: true, updatedAt: true }, take: 500 }),
      db.goal.findMany({ where: { userId, status: 'ACTIVE' }, select: { id: true, title: true, createdAt: true, updatedAt: true }, take: 500 }),
      db.note.findMany({ where: { userId, isArchived: false }, select: { id: true, title: true, createdAt: true, updatedAt: true }, take: 500 }),
    ]);
    await dupCheck('possible-duplicate', 'task', dupTasks);
    await dupCheck('possible-duplicate', 'project', dupProjects.map((p) => ({ ...p, title: p.name })));
    await dupCheck('possible-duplicate', 'goal', dupGoals);
    await dupCheck('possible-duplicate', 'note', dupNotes);
    const catSeen = new Map<string, boolean>();
    for (const c of categories) {
      const key = `${c.type}:${normalizeSearchText(c.name)}`;
      if (catSeen.has(key)) push('category-duplicate-name', 'category', c.id, c.name, c.createdAt, c.updatedAt);
      else catSeen.set(key, true);
    }

    const capped = out.slice(0, 60);
    const byRule = new Map<OrganizeRuleId, OrganizeSuggestionDto[]>();
    for (const s of capped) {
      const list = byRule.get(s.ruleId) ?? [];
      list.push(s);
      byRule.set(s.ruleId, list);
    }
    return {
      total: capped.length,
      groups: [...byRule.entries()].map(([ruleId, items]) => ({ ruleId, count: items.length, items })),
    };
  }

  static async dismissSuggestion(userId: string, input: DismissOrganizeInput): Promise<{ ok: true }> {
    await db.organizeDismissal.upsert({
      where: { userId_ruleId_entityType_entityId: { userId, ruleId: input.ruleId, entityType: input.entityType, entityId: input.entityId } },
      create: { userId, ruleId: input.ruleId, entityType: input.entityType, entityId: input.entityId },
      update: { dismissedAt: new Date() },
    });
    return { ok: true };
  }

  static async undismissSuggestion(userId: string, input: DismissOrganizeInput): Promise<{ ok: true }> {
    await db.organizeDismissal.deleteMany({
      where: { userId, ruleId: input.ruleId, entityType: input.entityType, entityId: input.entityId },
    });
    return { ok: true };
  }

  // ---------------- Calendar ----------------
  static async calendar(userId: string, from: string, to: string): Promise<CalendarDto> {
    const fromDate = new Date(`${from}T00:00:00.000Z`);
    const toDate = new Date(`${to}T00:00:00.000Z`);
    if ((toDate.getTime() - fromDate.getTime()) / DAY > 92) {
      throw ServiceError.badRequest('Calendar range must be 92 days or less');
    }
    const range = { gte: fromDate, lte: toDate };
    const [tasks, projects, goals, goalMilestones, projectMilestones, habits] = await Promise.all([
      db.task.findMany({ where: { userId, status: { notIn: ['DONE', 'CANCELLED'] }, dueDate: range }, select: { id: true, title: true, dueDate: true, status: true }, take: 500 }),
      db.project.findMany({ where: { userId, status: 'ACTIVE', targetDate: range }, select: { id: true, name: true, targetDate: true }, take: 200 }),
      db.goal.findMany({ where: { userId, status: 'ACTIVE', targetDate: range }, select: { id: true, title: true, targetDate: true }, take: 200 }),
      db.goalMilestone.findMany({ where: { goal: { userId }, targetDate: range }, select: { id: true, title: true, targetDate: true, isCompleted: true, goalId: true }, take: 200 }),
      db.projectMilestone.findMany({ where: { project: { userId }, targetDate: range }, select: { id: true, title: true, targetDate: true, isCompleted: true, projectId: true }, take: 200 }),
      db.habitDefinition.findMany({
        where: { userId, isArchived: false, isPaused: false },
        select: { id: true, title: true, schedule: { select: { frequency: true, targetDaysOfWeek: true } } },
        take: 100,
      }),
    ]);
    const items: CalendarItemDto[] = [
      ...tasks.map((t) => ({ type: 'task' as const, id: t.id, title: t.title, date: dateStr(t.dueDate)!, kind: 'due' as const, meta: t.status })),
      ...projects.map((p) => ({ type: 'project' as const, id: p.id, title: p.name, date: dateStr(p.targetDate)!, kind: 'target' as const })),
      ...goals.map((g) => ({ type: 'goal' as const, id: g.id, title: g.title, date: dateStr(g.targetDate)!, kind: 'target' as const })),
      ...goalMilestones.map((m) => ({ type: 'goal' as const, id: m.goalId, title: m.title, date: dateStr(m.targetDate)!, kind: 'milestone' as const, meta: m.isCompleted ? 'DONE' : null })),
      ...projectMilestones.map((m) => ({ type: 'project' as const, id: m.projectId, title: m.title, date: dateStr(m.targetDate)!, kind: 'milestone' as const, meta: m.isCompleted ? 'DONE' : null })),
    ];
    // Habit schedule indicators for each day in range (bounded).
    for (const habit of habits) {
      if (!habit.schedule) continue;
      for (let d = new Date(fromDate); d <= toDate; d = new Date(d.getTime() + DAY)) {
        const scheduled = habit.schedule.frequency === 'DAILY'
          || (habit.schedule.frequency === 'SPECIFIC_DAYS' && habit.schedule.targetDaysOfWeek.includes(d.getUTCDay()));
        if (scheduled) {
          items.push({ type: 'habit', id: habit.id, title: habit.title, date: dateStr(d)!, kind: 'habit' });
        }
      }
    }
    items.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
    return { from, to, items: items.slice(0, 1000) };
  }

  /** Per-currency totals helper reused by dashboard/project summaries. */
  static async currencyTotals(userId: string, where: Prisma.TransactionWhereInput) {
    const grouped = await db.transaction.groupBy({ by: ['currency', 'type'], where: { userId, ...where }, _sum: { amount: true } });
    const map = new Map<string, { income: string; expense: string }>();
    for (const row of grouped) {
      const e = map.get(row.currency) ?? { income: '0.00', expense: '0.00' };
      if (row.type === 'INCOME') e.income = decimalString(row._sum.amount);
      else e.expense = decimalString(row._sum.amount);
      map.set(row.currency, e);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([currency, t]) => ({
      currency, incomeTotal: t.income, expenseTotal: t.expense,
      netTotal: subtractDecimalStrings(t.income, t.expense),
    }));
  }
}
