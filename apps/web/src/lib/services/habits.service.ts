// Life OS — Habit Management Service Layer
// Standards: FR-HABIT-001 through FR-HABIT-015, AGENTS.md §4, NFR-SEC-003, ADR 0001 §8.1

import {
  HABIT_MEDICAL_DISCLAIMER_AR,
  HABIT_MEDICAL_DISCLAIMER_EN,
  calculateHabitRollingTrends,
  type CreateHabitDefinitionInput,
  type CreateHabitRecordInput,
  type HabitFrequency,
  type HabitQueryFilter,
  type HabitRecordDto,
  type HabitRecordQueryFilter,
  type HabitRecordType,
  type HabitRollingTrends,
  type HabitScheduleDto,
  type HabitType,
  type HabitWithScheduleDto,
  type TimeOfDay,
  type UpdateHabitDefinitionInput,
} from '@lifeos/contracts';
import { db, Prisma, type HabitDefinition, type HabitSchedule, type HabitRecord } from '@lifeos/database';
import { parsePagination, ServiceError } from './base.service';
import { getLocalDateString, resolveTimeZone } from '../timezone';
import { areaSelect, areaWhere, assertOwnedLink, searchWhere, serializeArea } from './connected.shared';

function serializeSchedule(s: HabitSchedule): HabitScheduleDto {
  return {
    id: s.id,
    habitDefinitionId: s.habitDefinitionId ?? '',
    frequency: s.frequency as HabitFrequency,
    targetDaysOfWeek: s.targetDaysOfWeek ?? null,
    targetCountPerPeriod: s.targetCountPerPeriod ?? null,
    preferredTimeOfDay: (s.preferredTimeOfDay as TimeOfDay) ?? null,
    createdAt: s.createdAt
      ? (s.createdAt instanceof Date ? s.createdAt.toISOString() : new Date(s.createdAt).toISOString())
      : new Date().toISOString(),
    updatedAt: s.updatedAt
      ? (s.updatedAt instanceof Date ? s.updatedAt.toISOString() : new Date(s.updatedAt).toISOString())
      : new Date().toISOString(),
  };
}

function serializeRecord(r: HabitRecord): HabitRecordDto {
  return {
    id: r.id,
    habitDefinitionId: r.habitDefinitionId,
    timestamp: r.timestamp.toISOString(),
    recordType: r.recordType as HabitRecordType,
    emotionalState: r.emotionalState ?? null,
    contextNote: r.contextNote ?? null,
    recoveryAction: r.recoveryAction ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

export function computeRollingTrends(
  records: HabitRecord[],
  schedule: HabitSchedule | null,
  referenceDate: Date = new Date()
): HabitRollingTrends {
  return calculateHabitRollingTrends(
    records,
    schedule
      ? {
          frequency: schedule.frequency,
          targetDaysOfWeek: schedule.targetDaysOfWeek ? [...schedule.targetDaysOfWeek] : null,
          targetCountPerPeriod: schedule.targetCountPerPeriod,
        }
      : null,
    referenceDate
  );
}

export type HabitWithRelations = HabitDefinition & {
  schedule?: HabitSchedule | null;
  replacementHabit?: { id: string; title: string } | null;
  goal?: { id: string; title: string } | null;
  area?: { id: string; name: string; colorTag: string | null; iconTag: string | null } | null;
  records?: HabitRecord[];
};
const habitInclude = {
  schedule: true,
  replacementHabit: { select: { id: true, title: true } },
  goal: { select: { id: true, title: true } },
  area: areaSelect,
  records: { orderBy: { timestamp: 'desc' as const }, take: 100 },
};

export function serializeHabitWithSchedule(
  h: HabitWithRelations,
  timeZone?: string | null
): HabitWithScheduleDto {
  const schedule = h.schedule ? serializeSchedule(h.schedule) : null;
  const trends = computeRollingTrends(h.records ?? [], h.schedule ?? null);

  // "Today" is the user's local calendar day, so a check-in is attributed to
  // the correct day for users east or west of UTC.
  const todayStr = getLocalDateString(timeZone);
  const todayRecordRaw = (h.records ?? []).find(
    (r: HabitRecord) => getLocalDateString(timeZone, new Date(r.timestamp)) === todayStr
  );
  const todayRecord = todayRecordRaw ? serializeRecord(todayRecordRaw) : null;

  return {
    id: h.id,
    userId: h.userId,
    title: h.title,
    type: h.type as HabitType,
    desiredOutcome: h.desiredOutcome ?? null,
    cues: h.cues ?? null,
    consequences: h.consequences ?? null,
    replacementHabitId: h.replacementHabitId ?? null,
    replacementHabit: h.replacementHabit
      ? { id: h.replacementHabit.id, title: h.replacementHabit.title }
      : null,
    goalId: h.goalId ?? null,
    goal: h.goal ?? null,
    areaId: h.areaId ?? null,
    area: serializeArea(h.area),
    isArchived: h.isArchived ?? false,
    isPaused: h.isPaused ?? false,
    schedule,
    trends,
    todayRecord,
    createdAt: h.createdAt.toISOString(),
    updatedAt: h.updatedAt.toISOString(),
  };
}

/**
 * "Today" comes from the device that made the request. A request that names no
 * zone is read as UTC; nothing is stored, so it cannot go stale.
 */
function requestTimeZone(timeZone?: string | null): string {
  return resolveTimeZone(timeZone);
}

export class HabitsService {
  static readonly MEDICAL_DISCLAIMER = {
    en: HABIT_MEDICAL_DISCLAIMER_EN,
    ar: HABIT_MEDICAL_DISCLAIMER_AR,
  };

  static async listHabits(
    userId: string,
    filter?: HabitQueryFilter,
    zone?: string | null
  ): Promise<{ items: HabitWithScheduleDto[]; total: number; page: number; limit: number; hasMore: boolean }> {
    const timeZone = requestTimeZone(zone);
    const { page, limit, skip, take } = parsePagination(filter);

    const where: Prisma.HabitDefinitionWhereInput = {
      userId,
      ...(filter?.type ? { type: filter.type } : {}),
      ...(filter?.isArchived !== undefined
        ? { isArchived: filter.isArchived }
        : { isArchived: false }),
      ...(filter?.isPaused !== undefined ? { isPaused: filter.isPaused } : {}),
      ...(filter?.goalId ? { goalId: filter.goalId } : {}),
      ...areaWhere(filter?.areaId),
      ...searchWhere(['title', 'desiredOutcome'], filter?.search),
    };

    const [items, total] = await Promise.all([
      db.habitDefinition.findMany({
        where,
        include: habitInclude,
        orderBy: [{ isPaused: 'asc' }, { createdAt: 'desc' }],
        skip,
        take,
      }),
      db.habitDefinition.count({ where }),
    ]);

    return {
      items: items.map((habit) => serializeHabitWithSchedule(habit, timeZone)),
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  static async getHabit(userId: string, id: string, zone?: string | null): Promise<HabitWithScheduleDto> {
    const habit = await db.habitDefinition.findFirst({
      where: { id, userId },
      include: habitInclude,
    });
    if (!habit) {
      throw ServiceError.notFound('Habit not found');
    }
    return serializeHabitWithSchedule(habit, requestTimeZone(zone));
  }

  static async createHabit(
    userId: string,
    input: CreateHabitDefinitionInput,
    zone?: string | null
  ): Promise<HabitWithScheduleDto> {
    // Cross-user relationship validation: replacementHabitId
    if (input.replacementHabitId) {
      const replacement = await db.habitDefinition.findFirst({
        where: { id: input.replacementHabitId, userId },
      });
      if (!replacement) {
        throw ServiceError.badRequest('Replacement habit not found or belongs to another user', [
          {
            field: 'replacementHabitId',
            code: 'INVALID_RELATIONSHIP',
            messageKey: 'VALIDATION_REPLACEMENT_HABIT_NOT_FOUND',
          },
        ]);
      }
    }

    await assertOwnedLink(userId, 'goal', input.goalId);
    await assertOwnedLink(userId, 'area', input.areaId);

    const created = await db.habitDefinition.create({
      data: {
        userId,
        title: input.title,
        type: input.type,
        desiredOutcome: input.desiredOutcome ?? null,
        cues: input.cues ?? null,
        consequences: input.consequences ?? null,
        replacementHabitId: input.replacementHabitId ?? null,
        goalId: input.goalId ?? null,
        areaId: input.areaId ?? null,
        schedule: input.schedule
          ? {
              create: {
                frequency: input.schedule.frequency,
                targetDaysOfWeek: input.schedule.targetDaysOfWeek ? [...input.schedule.targetDaysOfWeek] : [],
                targetCountPerPeriod: input.schedule.targetCountPerPeriod ?? null,
                preferredTimeOfDay: input.schedule.preferredTimeOfDay ?? null,
              },
            }
          : undefined,
      },
      include: habitInclude,
    });

    return serializeHabitWithSchedule(created, requestTimeZone(zone));
  }

  static async updateHabit(
    userId: string,
    id: string,
    input: UpdateHabitDefinitionInput,
    zone?: string | null
  ): Promise<HabitWithScheduleDto> {
    const existing = await db.habitDefinition.findFirst({
      where: { id, userId },
      include: { schedule: true },
    });
    if (!existing) {
      throw ServiceError.notFound('Habit not found');
    }

    if (input.replacementHabitId && input.replacementHabitId !== existing.replacementHabitId) {
      const replacement = await db.habitDefinition.findFirst({
        where: { id: input.replacementHabitId, userId },
      });
      if (!replacement) {
        throw ServiceError.badRequest('Replacement habit not found or belongs to another user', [
          {
            field: 'replacementHabitId',
            code: 'INVALID_RELATIONSHIP',
            messageKey: 'VALIDATION_REPLACEMENT_HABIT_NOT_FOUND',
          },
        ]);
      }
    }

    if (input.replacementHabitId && input.replacementHabitId === id) {
      throw ServiceError.badRequest('A habit cannot be its own replacement', [
        { field: 'replacementHabitId', code: 'INVALID_RELATIONSHIP', messageKey: 'VALIDATION_REPLACEMENT_HABIT_NOT_FOUND' },
      ]);
    }
    if (input.goalId && input.goalId !== existing.goalId) await assertOwnedLink(userId, 'goal', input.goalId);
    if (input.areaId && input.areaId !== existing.areaId) await assertOwnedLink(userId, 'area', input.areaId);

    // Update definition
    await db.habitDefinition.update({
      where: { id },
      data: {
        title: input.title ?? existing.title,
        desiredOutcome: input.desiredOutcome !== undefined ? input.desiredOutcome : existing.desiredOutcome,
        cues: input.cues !== undefined ? input.cues : existing.cues,
        consequences: input.consequences !== undefined ? input.consequences : existing.consequences,
        replacementHabitId: input.replacementHabitId !== undefined ? input.replacementHabitId : existing.replacementHabitId,
        goalId: input.goalId !== undefined ? input.goalId : existing.goalId,
        areaId: input.areaId !== undefined ? input.areaId : existing.areaId,
        isArchived: input.isArchived !== undefined ? input.isArchived : existing.isArchived,
        isPaused: input.isPaused !== undefined ? input.isPaused : existing.isPaused,
      },
    });

    // Update schedule if provided
    if (input.schedule) {
      await db.habitSchedule.upsert({
        where: { habitDefinitionId: id },
        create: {
          habitDefinitionId: id,
          frequency: input.schedule.frequency,
          targetDaysOfWeek: input.schedule.targetDaysOfWeek ? [...input.schedule.targetDaysOfWeek] : [],
          targetCountPerPeriod: input.schedule.targetCountPerPeriod ?? null,
          preferredTimeOfDay: input.schedule.preferredTimeOfDay ?? null,
        },
        update: {
          frequency: input.schedule.frequency,
          targetDaysOfWeek: input.schedule.targetDaysOfWeek ? [...input.schedule.targetDaysOfWeek] : [],
          targetCountPerPeriod: input.schedule.targetCountPerPeriod ?? null,
          preferredTimeOfDay: input.schedule.preferredTimeOfDay ?? null,
        },
      });
    }

    return this.getHabit(userId, id, zone);
  }

  static async deleteHabit(userId: string, id: string): Promise<void> {
    const existing = await db.habitDefinition.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw ServiceError.notFound('Habit not found');
    }

    // Non-destructive note detachment hook (FR-NOTE-002, ADR 0001 §8.1)
    await db.note.updateMany({
      where: { habitDefinitionId: id, userId },
      data: {
        detachedParentTitle: existing.title,
        detachedParentType: 'HABIT',
        detachedAt: new Date(),
        habitDefinitionId: null,
      },
    });

    await db.habitDefinition.delete({ where: { id } });
  }

  static async createRecord(userId: string, input: CreateHabitRecordInput): Promise<HabitRecordDto> {
    const habit = await db.habitDefinition.findFirst({
      where: { id: input.habitDefinitionId, userId },
    });
    if (!habit) {
      throw ServiceError.notFound('Habit not found');
    }

    const timestamp = input.timestamp ? new Date(input.timestamp) : new Date();

    const record = await db.habitRecord.create({
      data: {
        habitDefinitionId: input.habitDefinitionId,
        userId,
        timestamp,
        recordType: input.recordType,
        emotionalState: input.emotionalState ?? null,
        contextNote: input.contextNote ?? null,
        recoveryAction: input.recoveryAction ?? null,
      },
    });

    return serializeRecord(record);
  }

  static async listRecords(
    userId: string,
    filter?: HabitRecordQueryFilter
  ): Promise<{ items: HabitRecordDto[]; total: number; page: number; limit: number; hasMore: boolean }> {
    const { page, limit, skip, take } = parsePagination(filter);

    const where: Prisma.HabitRecordWhereInput = {
      userId,
      ...(filter?.habitDefinitionId ? { habitDefinitionId: filter.habitDefinitionId } : {}),
      ...(filter?.recordType ? { recordType: filter.recordType } : {}),
      ...(filter?.startDate || filter?.endDate
        ? {
            timestamp: {
              ...(filter.startDate ? { gte: new Date(filter.startDate) } : {}),
              ...(filter.endDate ? { lte: new Date(filter.endDate) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.habitRecord.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip,
        take,
      }),
      db.habitRecord.count({ where }),
    ]);

    return {
      items: items.map(serializeRecord),
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }
}
