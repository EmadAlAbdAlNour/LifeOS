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

    const [
      preferences,
      tasksRes,
      projectsRes,
      goalsRes,
      habitsRes,
      recordsRes,
      categories,
      transactionsRes,
      budgets,
      savingsTargets,
      notesRes,
    ] = await Promise.all([
      db.userPreferences.findUnique({ where: { userId } }),
      TasksService.listTasks(userId, { limit: 10000 }),
      ProjectsService.listProjects(userId, { limit: 10000, includeArchived: true }),
      GoalsService.listGoals(userId, { limit: 10000, includeArchived: true }),
      HabitsService.listHabits(userId, { limit: 10000 }),
      HabitsService.listRecords(userId, { limit: 10000 }),
      FinancesService.listCategories(userId),
      FinancesService.listTransactions(userId, { limit: 10000 }),
      db.budget.findMany({ where: { userId } }),
      FinancesService.listSavingsTargets(userId),
      NotesService.listNotes(userId, { limit: 10000 }),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      schemaVersion: '1.0.0',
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
            timezone: preferences.timezone,
            updatedAt: preferences.updatedAt.toISOString(),
          }
        : null,
      tasks: tasksRes.items,
      projects: projectsRes.items,
      goals: goalsRes.items,
      habits: habitsRes.items,
      habitRecords: recordsRes.items,
      financeCategories: categories,
      transactions: transactionsRes.items,
      budgets: budgets.map((b) => ({
        id: b.id,
        userId: b.userId,
        categoryId: b.categoryId,
        currency: b.currency,
        month: b.month,
        amount: b.amount.toString(),
      })),
      savingsTargets,
      notes: notesRes.items,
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
