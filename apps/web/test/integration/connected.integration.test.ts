// Life OS — Connected system against real PostgreSQL (integration).
// Covers ownership isolation, explicit inbox membership, Life Areas,
// related items, per-currency project finance, search, organize dismissals,
// calendar bounds, milestone CRUD, and export completeness.
// Disposable local database only (AGENTS.md §6.5).

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '@lifeos/database';
import { assertSafeDisposableDatabaseUrl } from '../../../../packages/database/test/integration/safety-guard';
import { ConnectedService } from '../../src/lib/services/connected.service';
import { DataService } from '../../src/lib/services/data.service';
import { FinancesService } from '../../src/lib/services/finances.service';
import { GoalsService } from '../../src/lib/services/goals.service';
import { HabitsService } from '../../src/lib/services/habits.service';
import { NotesService } from '../../src/lib/services/notes.service';
import { ProjectsService } from '../../src/lib/services/projects.service';
import { TasksService } from '../../src/lib/services/tasks.service';

const USER_ID = 'usr-connected-integration-0001';
const OTHER_ID = 'usr-connected-integration-0002';

async function clean() {
  for (const userId of [USER_ID, OTHER_ID]) {
    await db.organizeDismissal.deleteMany({ where: { userId } });
    await db.transaction.deleteMany({ where: { userId } });
    await db.savingsTarget.deleteMany({ where: { userId } });
    await db.budget.deleteMany({ where: { userId } });
    await db.financeCategory.deleteMany({ where: { userId } });
    await db.note.deleteMany({ where: { userId } });
    await db.habitRecord.deleteMany({ where: { habitDefinition: { userId } } });
    await db.habitDefinition.deleteMany({ where: { userId } });
    await db.task.deleteMany({ where: { userId } });
    await db.project.deleteMany({ where: { userId } });
    await db.goal.deleteMany({ where: { userId } });
    await db.lifeArea.deleteMany({ where: { userId } });
    await db.userPreferences.deleteMany({ where: { userId } });
    await db.user.deleteMany({ where: { id: userId } });
  }
}

beforeAll(async () => {
  assertSafeDisposableDatabaseUrl(process.env.DATABASE_URL);
  await clean();
  await db.user.create({
    data: {
      id: USER_ID,
      email: 'connected.integration@lifeos.local',
      passwordHash: 'x',
      preferences: { create: { timezone: 'Africa/Cairo', weekStartsOn: 6, locale: 'ar', theme: 'SYSTEM' } },
    },
  });
  await db.user.create({
    data: { id: OTHER_ID, email: 'connected.other@lifeos.local', passwordHash: 'x' },
  });
});

afterAll(async () => {
  await clean();
  await db.$disconnect();
});

describe('Connected system (real database)', () => {
  it('links habit/savings/project/task/note through goal, project and area; related items agree', async () => {
    const area = await ConnectedService.createArea(USER_ID, { name: 'الصحة' });
    const goal = await GoalsService.createGoal(USER_ID, {
      title: 'لياقة أفضل', metricType: 'HABIT_CONSISTENCY', areaId: area.id,
      milestones: [{ title: 'أول شهر' }],
    });
    const project = await ProjectsService.createProject(USER_ID, {
      name: 'برنامج الجري', goalId: goal.id, areaId: area.id,
    });
    const task = await TasksService.createTask(USER_ID, {
      title: 'شراء حذاء جري', projectId: project.id, areaId: area.id,
    });
    const habit = await HabitsService.createHabit(USER_ID, {
      title: 'جري صباحي', type: 'POSITIVE', goalId: goal.id, areaId: area.id,
      schedule: { frequency: 'DAILY' },
    });
    const savings = await FinancesService.createSavingsTarget(USER_ID, {
      title: 'معدات', currency: 'EGP', targetAmount: '5000.00', currentAmount: '1250.50', goalId: goal.id,
    });
    const note = await NotesService.createNote(USER_ID, {
      title: 'خطة الجري', content: '...', projectId: project.id, areaId: area.id,
    });

    expect(task.project?.id).toBe(project.id);
    expect(habit.goal?.id).toBe(goal.id);
    expect(savings.goal?.id).toBe(goal.id);
    expect(note.area?.id).toBe(area.id);

    const related = await ConnectedService.related(USER_ID, 'goal', goal.id);
    const byKey = Object.fromEntries(related.groups.map((g) => [g.key, g]));
    expect(byKey.projects.items.map((i) => i.id)).toContain(project.id);
    expect(byKey.tasks.items.map((i) => i.id)).toContain(task.id); // via project
    expect(byKey.habits.items.map((i) => i.id)).toContain(habit.id);
    expect(byKey.savingsTargets.items.map((i) => i.id)).toContain(savings.id);
    expect(byKey.milestones.count).toBe(1);
    expect(byKey.area.items[0].id).toBe(area.id);

    const overview = await ConnectedService.areaOverview(USER_ID, area.id, '2026-12-26');
    expect(overview.counts).toMatchObject({ tasks: 1, projects: 1, goals: 1, habits: 1, notes: 1 });

    // Goal milestone CRUD (Phase 0).
    const milestone = goal.milestones[0];
    const updated = await GoalsService.updateMilestone(USER_ID, goal.id, milestone.id, { isCompleted: true, order: 2 });
    expect(updated.isCompleted).toBe(true);
    expect(updated.order).toBe(2);
    await GoalsService.deleteMilestone(USER_ID, goal.id, milestone.id);
    expect(await db.goalMilestone.count({ where: { goalId: goal.id } })).toBe(0);

    // Archiving the area preserves every record; hard delete only SetNulls.
    await ConnectedService.deleteArea(USER_ID, area.id);
    expect(await db.task.count({ where: { id: task.id } })).toBe(1);
    await ConnectedService.deleteArea(USER_ID, area.id, true);
    const orphanTask = await db.task.findUnique({ where: { id: task.id } });
    expect(orphanTask?.areaId).toBeNull();
    expect(orphanTask?.projectId).toBe(project.id);
  });

  it('rejects cross-account links everywhere and hides other users’ records', async () => {
    const otherGoal = await GoalsService.createGoal(OTHER_ID, { title: 'هدف آخر', metricType: 'NUMERIC' });
    const otherProject = await ProjectsService.createProject(OTHER_ID, { name: 'مشروع آخر' });
    const otherArea = await ConnectedService.createArea(OTHER_ID, { name: 'منطقة أخرى' });

    await expect(TasksService.createTask(USER_ID, { title: 'x', projectId: otherProject.id })).rejects.toMatchObject({ status: 400 });
    await expect(TasksService.createTask(USER_ID, { title: 'x', goalId: otherGoal.id })).rejects.toMatchObject({ status: 400 });
    await expect(TasksService.createTask(USER_ID, { title: 'x', areaId: otherArea.id })).rejects.toMatchObject({ status: 400 });
    await expect(HabitsService.createHabit(USER_ID, { title: 'x', type: 'POSITIVE', goalId: otherGoal.id })).rejects.toMatchObject({ status: 400 });
    await expect(FinancesService.createSavingsTarget(USER_ID, {
      title: 'x', currency: 'USD', targetAmount: '10.00', goalId: otherGoal.id,
    })).rejects.toMatchObject({ status: 400 });
    await expect(ConnectedService.related(USER_ID, 'goal', otherGoal.id)).rejects.toMatchObject({ status: 404 });
    await expect(ConnectedService.areaOverview(USER_ID, otherArea.id, '2026-12-26')).rejects.toMatchObject({ status: 404 });
  });

  it('inbox membership is explicit: unlinked is not inbox; processing removes deliberately', async () => {
    const loose = await TasksService.createTask(USER_ID, { title: 'مهمة حرة بلا روابط' });
    const captured = await TasksService.createTask(USER_ID, { title: 'فكرة سريعة', inInbox: true });
    const capturedNote = await NotesService.createNote(USER_ID, { title: 'ملحوظة سريعة', content: '', inInbox: true });

    let inbox = await ConnectedService.inbox(USER_ID);
    expect(inbox.items.map((i) => i.id)).toContain(captured.id);
    expect(inbox.items.map((i) => i.id)).toContain(capturedNote.id);
    expect(inbox.items.map((i) => i.id)).not.toContain(loose.id);

    const project = await ProjectsService.createProject(USER_ID, { name: 'مشروع المعالجة' });
    await ConnectedService.processInbox(USER_ID, {
      entityType: 'task', entityId: captured.id, action: 'link', projectId: project.id,
    });
    const linked = await db.task.findUnique({ where: { id: captured.id } });
    expect(linked?.projectId).toBe(project.id);
    expect(linked?.inboxAt).toBeNull();

    // Note schedule is rejected with guidance, not silently converted.
    await expect(ConnectedService.processInbox(USER_ID, {
      entityType: 'note', entityId: capturedNote.id, action: 'schedule', dueDate: '2026-12-27',
    })).rejects.toMatchObject({ status: 400 });

    const converted = await ConnectedService.processInbox(USER_ID, {
      entityType: 'note', entityId: capturedNote.id, action: 'convert',
    });
    expect(converted.convertedId).toBeTruthy();
    inbox = await ConnectedService.inbox(USER_ID);
    expect(inbox.items.map((i) => i.id)).not.toContain(capturedNote.id);
  });

  it('project finance totals stay per-currency and exact', async () => {
    const project = await ProjectsService.createProject(USER_ID, { name: 'مشروع مالي' });
    const category = await FinancesService.createCategory(USER_ID, { name: 'مصروفات مشروع', type: 'EXPENSE' });
    const income = await FinancesService.createCategory(USER_ID, { name: 'دخل مشروع', type: 'INCOME' });
    await FinancesService.createTransaction(USER_ID, {
      date: '2026-12-20', amount: '0.10', currency: 'USD', type: 'EXPENSE', categoryId: category.id, projectId: project.id,
    });
    await FinancesService.createTransaction(USER_ID, {
      date: '2026-12-21', amount: '0.20', currency: 'USD', type: 'EXPENSE', categoryId: category.id, projectId: project.id,
    });
    await FinancesService.createTransaction(USER_ID, {
      date: '2026-12-21', amount: '100.00', currency: 'EGP', type: 'EXPENSE', categoryId: category.id, projectId: project.id,
    });
    await FinancesService.createTransaction(USER_ID, {
      date: '2026-12-22', amount: '50.00', currency: 'USD', type: 'INCOME', categoryId: income.id, projectId: project.id,
    });

    const dto = await ProjectsService.getProject(USER_ID, project.id);
    const byCurrency = Object.fromEntries((dto.spendByCurrency ?? []).map((t) => [t.currency, t]));
    expect(byCurrency.USD).toMatchObject({ incomeTotal: '50.00', expenseTotal: '0.30', netTotal: '49.70' });
    expect(byCurrency.EGP).toMatchObject({ incomeTotal: '0.00', expenseTotal: '100.00', netTotal: '-100.00' });
    expect(Object.keys(byCurrency)).toHaveLength(2); // never combined

    // Unlinking a transaction deletes neither record.
    const tx = await db.transaction.findFirst({ where: { userId: USER_ID, projectId: project.id } });
    await FinancesService.updateTransaction(USER_ID, tx!.id, { projectId: null });
    expect(await db.transaction.count({ where: { id: tx!.id } })).toBe(1);
    expect(await db.project.count({ where: { id: project.id } })).toBe(1);

    // Type/category mismatch is a clean 400.
    await expect(FinancesService.createTransaction(USER_ID, {
      date: '2026-12-22', amount: '1.00', currency: 'USD', type: 'INCOME', categoryId: category.id,
    })).rejects.toMatchObject({ status: 400 });
  });

  it('search finds Arabic records across types; organize dismissals persist; calendar is bounded', async () => {
    await TasksService.createTask(USER_ID, { title: 'مشروع التسويق الرقمي' });
    await NotesService.createNote(USER_ID, { title: 'أفكار مشروع التسويق', content: '' });
    const results = await ConnectedService.search(USER_ID, 'مشروع التسويق');
    const types = results.groups.map((g) => g.type);
    expect(types).toContain('task');
    expect(types).toContain('note');
    // Prefix match ranks before substring match within tasks.
    const taskGroup = results.groups.find((g) => g.type === 'task');
    expect(taskGroup?.items[0].title).toBe('مشروع التسويق الرقمي');

    const stale = await db.task.create({
      data: {
        userId: USER_ID, title: 'مهمة قديمة بلا سياق', status: 'TODO',
        createdAt: new Date(Date.now() - 20 * 86400000),
      },
    });
    let suggestions = await ConnectedService.organizeSuggestions(USER_ID);
    const hit = suggestions.groups
      .find((g) => g.ruleId === 'task-no-context')?.items.find((i) => i.entityId === stale.id);
    expect(hit).toBeTruthy();
    expect(hit?.reasonKey).toBe('organize.reason.task-no-context');

    await ConnectedService.dismissSuggestion(USER_ID, {
      ruleId: 'task-no-context', entityType: 'task', entityId: stale.id,
    });
    suggestions = await ConnectedService.organizeSuggestions(USER_ID);
    expect(suggestions.groups
      .find((g) => g.ruleId === 'task-no-context')?.items.some((i) => i.entityId === stale.id)).toBeFalsy();

    await expect(ConnectedService.calendar(USER_ID, '2026-01-01', '2026-12-31'))
      .rejects.toMatchObject({ status: 400 });
    const cal = await ConnectedService.calendar(USER_ID, '2026-12-21', '2026-12-27');
    expect(cal.items.every((i) => i.date >= '2026-12-21' && i.date <= '2026-12-27')).toBe(true);
  });

  it('note multi-parent is a clean 400, and export is complete beyond one page', async () => {
    const project = await ProjectsService.createProject(USER_ID, { name: 'مشروع الملاحظات' });
    const goal = await GoalsService.createGoal(USER_ID, { title: 'هدف الملاحظات', metricType: 'NUMERIC' });
    await expect(NotesService.createNote(USER_ID, {
      title: 'ملحوظة مزدوجة', content: '', projectId: project.id, goalId: goal.id,
    })).rejects.toMatchObject({ status: 400 });

    await db.task.createMany({
      data: Array.from({ length: 105 }, (_, i) => ({ userId: USER_ID, title: `مهمة تصدير ${i}` })),
    });
    const exported = await DataService.exportUserData(USER_ID);
    const totalTasks = await db.task.count({ where: { userId: USER_ID } });
    expect(exported.tasks.length).toBe(totalTasks);
    expect(exported.tasks.length).toBeGreaterThan(100);
    expect(exported.completeness?.counts.tasks).toBe(totalTasks);
    expect(exported.lifeAreas).toBeDefined();
  });
});
