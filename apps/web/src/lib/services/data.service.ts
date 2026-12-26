// Life OS — Data Export & Account Erasure Service Layer
// Standards: FR-DATA-001, FR-DATA-003, NFR-SEC-001, NFR-SEC-002, NFR-SEC-003, AGENTS.md §2.1, §2.2

import {
  type Locale,
  type SupportedCurrency,
  type ThemeMode,
  type UserDataExportDto,
} from '@lifeos/contracts';
import { db } from '@lifeos/database';
import { ServiceError } from './base.service';
import { FinancesService } from './finances.service';
import { GoalsService } from './goals.service';
import { HabitsService } from './habits.service';
import { NotesService } from './notes.service';
import { ProjectsService } from './projects.service';
import { TasksService } from './tasks.service';

export class DataService {
  /**
   * Generates a complete, structured JSON export of all 14 user-owned domain models.
   * Strictly excludes authentication secrets, password hashes, refresh tokens, and rate limits.
   * Standard: FR-DATA-001, NFR-SEC-001, NFR-SEC-002, NFR-SEC-003
   */
  static async exportUserData(userId: string): Promise<UserDataExportDto> {
    const userRecord = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!userRecord) {
      throw ServiceError.notFound('User not found');
    }

    // Page through every collection until exhausted — export must never
    // silently truncate (parsePagination caps a single page at 100).
    async function allPages<T>(fetchPage: (page: number) => Promise<{ items: T[]; hasMore: boolean }>): Promise<T[]> {
      const out: T[] = [];
      for (let page = 1; ; page++) {
        const batch = await fetchPage(page);
        out.push(...batch.items);
        if (!batch.hasMore) return out;
      }
    }
    const [preferences, tasks, projects, goals, habitsActive, habitsArchived, records, categories, transactions, budgets, savingsTargets, notesActive, notesArchived, lifeAreas, habitSchedules, checklistItems, dayReceipts, taskDueDateChanges, organizeDismissals] =
      await Promise.all([
        db.userPreferences.findUnique({ where: { userId } }),
        allPages((page) => TasksService.listTasks(userId, { page, limit: 100 })),
        allPages((page) => ProjectsService.listProjects(userId, { page, limit: 100, includeArchived: true })),
        allPages((page) => GoalsService.listGoals(userId, { page, limit: 100, includeArchived: true })),
        allPages((page) => HabitsService.listHabits(userId, { page, limit: 100, isArchived: false })),
        allPages((page) => HabitsService.listHabits(userId, { page, limit: 100, isArchived: true })),
        allPages((page) => HabitsService.listRecords(userId, { page, limit: 100 })),
        FinancesService.listCategories(userId),
        allPages((page) => FinancesService.listTransactions(userId, { page, limit: 100 })),
        db.budget.findMany({ where: { userId } }),
        FinancesService.listSavingsTargets(userId),
        allPages((page) => NotesService.listNotes(userId, { page, limit: 100, isArchived: false })),
        allPages((page) => NotesService.listNotes(userId, { page, limit: 100, isArchived: true })),
        db.lifeArea.findMany({ where: { userId }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
        db.habitSchedule.findMany({ where: { habitDefinition: { userId } } }),
        db.checklistItem.findMany({ where: { task: { userId } } }),
        db.dayReceipt.findMany({ where: { userId } }),
        db.taskDueDateChange.findMany({ where: { userId } }),
        db.organizeDismissal.findMany({ where: { userId } }),
      ]);
    const habits = [...habitsActive, ...habitsArchived];
    const notes = [...notesActive, ...notesArchived];
    const counts = {
      tasks: tasks.length, projects: projects.length, goals: goals.length,
      habits: habits.length, habitRecords: records.length,
      financeCategories: categories.length, transactions: transactions.length,
      budgets: budgets.length, savingsTargets: savingsTargets.length,
      notes: notes.length, lifeAreas: lifeAreas.length,
    };

    return {
      exportedAt: new Date().toISOString(),
      schemaVersion: '1.1.0',
      user: {
        id: userRecord.id,
        email: userRecord.email,
        name: userRecord.name,
        createdAt: userRecord.createdAt.toISOString(),
        updatedAt: userRecord.updatedAt.toISOString(),
      },
      preferences: preferences
        ? {
            userId: preferences.userId,
            locale: preferences.locale as Locale,
            theme: preferences.theme as ThemeMode,
            defaultCurrency: preferences.defaultCurrency as SupportedCurrency,
            weekStartsOn: preferences.weekStartsOn as 0 | 1 | 6,
            homeBlocks: (preferences.homeBlocks as Record<string, boolean> | null) ?? null,
            updatedAt: preferences.updatedAt.toISOString(),
          }
        : null,
      tasks,
      projects,
      goals,
      habits,
      habitRecords: records,
      financeCategories: categories,
      transactions,
      budgets: budgets.map((b) => ({
        id: b.id,
        userId: b.userId,
        categoryId: b.categoryId,
        currency: b.currency,
        month: b.month,
        amount: b.amount.toFixed(2),
      })),
      savingsTargets,
      notes,
      lifeAreas: lifeAreas.map((a) => ({
        id: a.id, name: a.name, colorTag: a.colorTag, iconTag: a.iconTag,
        sortOrder: a.sortOrder,
        archivedAt: a.archivedAt ? a.archivedAt.toISOString() : null,
        createdAt: a.createdAt.toISOString(), updatedAt: a.updatedAt.toISOString(),
      })),
      habitSchedules,
      checklistItems,
      dayReceipts,
      taskDueDateChanges,
      organizeDismissals,
      completeness: { complete: true, counts },
    };
  }

  /**
   * Irreversibly erases all user-owned domain records and credentials.
   * Standard: FR-DATA-003, NFR-SEC-004
   */
  static async wipeUserData(userId: string): Promise<{ erased: true; timestamp: string }> {
    const user = await db.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw ServiceError.notFound('User not found');
    }

    // Cascade deletes all user-owned relations: tasks, projects, goals, habits, records, finances, notes, tokens
    await db.user.delete({
      where: { id: userId },
    });

    return {
      erased: true,
      timestamp: new Date().toISOString(),
    };
  }
}
