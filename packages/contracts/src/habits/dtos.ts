// Life OS — Habit Data Transfer Objects (DTOs)
// Standards: FR-HABIT-001 through FR-HABIT-015

import type { PaginationParams } from '../common/pagination';
import type { ISODateTimeString, UUID } from '../common/types';
import type {
  HabitDefinition,
  HabitFrequency,
  HabitRecord,
  HabitRecordType,
  HabitRollingTrends,
  HabitSchedule,
  HabitType,
  TimeOfDay,
} from './types';

export interface SetHabitScheduleInput {
  readonly frequency: HabitFrequency;
  readonly targetDaysOfWeek?: readonly number[] | null;
  readonly targetCountPerPeriod?: number | null;
  readonly preferredTimeOfDay?: TimeOfDay | null;
}

export interface CreateHabitDefinitionInput {
  readonly title: string;
  readonly type: HabitType;
  readonly desiredOutcome?: string | null;
  readonly cues?: string | null;
  readonly consequences?: string | null;
  readonly replacementHabitId?: UUID | null;
  readonly goalId?: UUID | null;
  readonly areaId?: UUID | null;
  readonly schedule?: SetHabitScheduleInput;
}

export interface UpdateHabitDefinitionInput {
  readonly title?: string;
  readonly desiredOutcome?: string | null;
  readonly cues?: string | null;
  readonly consequences?: string | null;
  readonly replacementHabitId?: UUID | null;
  readonly goalId?: UUID | null;
  readonly areaId?: UUID | null;
  readonly isArchived?: boolean;
  readonly isPaused?: boolean;
  readonly schedule?: SetHabitScheduleInput;
}

export interface CreateHabitRecordInput {
  readonly habitDefinitionId: UUID;
  readonly timestamp?: ISODateTimeString;
  readonly recordType: HabitRecordType;
  readonly emotionalState?: string | null;
  readonly contextNote?: string | null;
  readonly recoveryAction?: string | null;
}

export interface HabitQueryFilter extends PaginationParams {
  readonly type?: HabitType;
  readonly goalId?: UUID;
  readonly areaId?: UUID | 'none';
  readonly search?: string;
  readonly isArchived?: boolean;
  readonly isPaused?: boolean;
}

export interface HabitRecordQueryFilter extends PaginationParams {
  readonly habitDefinitionId?: UUID;
  readonly startDate?: ISODateTimeString;
  readonly endDate?: ISODateTimeString;
  readonly recordType?: HabitRecordType;
}

export type HabitDefinitionDto = HabitDefinition;
export type HabitScheduleDto = HabitSchedule;
export type HabitRecordDto = HabitRecord;

export interface HabitWithScheduleDto extends HabitDefinition {
  readonly schedule?: HabitSchedule | null;
  readonly replacementHabit?: Pick<HabitDefinition, 'id' | 'title'> | null;
  readonly trends?: HabitRollingTrends;
  readonly todayRecord?: HabitRecord | null;
}
