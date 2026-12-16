import { describe, expect, it } from 'vitest';
import {
  createHabitDefinitionSchema,
  createHabitRecordSchema,
  habitQueryFilterSchema,
  habitRecordQueryFilterSchema,
  setHabitScheduleSchema,
  updateHabitDefinitionSchema,
} from '../src/habits';

describe('Habit Validation Schemas (packages/validation)', () => {
  const validUUID = 'b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22';

  describe('createHabitDefinitionSchema', () => {
    it('accepts POSITIVE habit definition', () => {
      const pos = createHabitDefinitionSchema.parse({
        title: 'Morning Hydration',
        type: 'POSITIVE',
        desiredOutcome: 'Drink 500ml of water right after waking up',
        schedule: {
          frequency: 'DAILY',
          preferredTimeOfDay: 'MORNING',
        },
      });
      expect(pos.title).toBe('Morning Hydration');
      expect(pos.type).toBe('POSITIVE');
      expect(pos.schedule?.frequency).toBe('DAILY');
    });

    it('accepts UNWANTED habit definition with positive replacement link', () => {
      const unw = createHabitDefinitionSchema.parse({
        title: 'Late Night Snacking',
        type: 'UNWANTED',
        desiredOutcome: 'Eliminate ultra-processed snacks after 9 PM',
        cues: 'Boredom while watching movies on the couch',
        consequences: 'Poor sleep quality, acid reflux',
        replacementHabitId: validUUID,
      });
      expect(unw.type).toBe('UNWANTED');
      expect(unw.replacementHabitId).toBe(validUUID);
    });

    it('rejects invalid habit types', () => {
      expect(() =>
        createHabitDefinitionSchema.parse({
          title: 'Exercise',
          type: 'NEUTRAL' as any,
        })
      ).toThrow();
    });
  });

  describe('setHabitScheduleSchema', () => {
    it('requires non-empty targetDaysOfWeek when frequency is SPECIFIC_DAYS', () => {
      expect(() =>
        setHabitScheduleSchema.parse({
          frequency: 'SPECIFIC_DAYS',
          targetDaysOfWeek: [],
        })
      ).toThrow(/VALIDATION_DAYS_REQUIRED_FOR_SPECIFIC_DAYS_SCHEDULE/);

      const valid = setHabitScheduleSchema.parse({
        frequency: 'SPECIFIC_DAYS',
        targetDaysOfWeek: [1, 3, 5],
      });
      expect(valid.targetDaysOfWeek).toEqual([1, 3, 5]);
    });

    it('requires positive targetCountPerPeriod when frequency is TARGET_COUNT_PER_WEEK', () => {
      expect(() =>
        setHabitScheduleSchema.parse({
          frequency: 'TARGET_COUNT_PER_WEEK',
          targetCountPerPeriod: 0,
        })
      ).toThrow(/VALIDATION_TARGET_COUNT_REQUIRED_FOR_WEEKLY_TARGET/);

      const valid = setHabitScheduleSchema.parse({
        frequency: 'TARGET_COUNT_PER_WEEK',
        targetCountPerPeriod: 3,
      });
      expect(valid.targetCountPerPeriod).toBe(3);
    });
  });

  describe('createHabitRecordSchema (Non-Punitive Check-Ins)', () => {
    it('accepts routine positive completion', () => {
      const rec = createHabitRecordSchema.parse({
        habitDefinitionId: validUUID,
        recordType: 'REGULAR_COMPLETION',
      });
      expect(rec.recordType).toBe('REGULAR_COMPLETION');
    });

    it('accepts neutral slip log with forward-looking reflections (FR-HABIT-007)', () => {
      const slip = createHabitRecordSchema.parse({
        habitDefinitionId: validUUID,
        recordType: 'SLIP',
        emotionalState: 'Tired and overwhelmed',
        contextNote: 'Ate cookies while working on deadline',
        recoveryAction: 'Keep herbal tea on desk; do not buy cookies next grocery run',
      });
      expect(slip.recordType).toBe('SLIP');
      expect(slip.recoveryAction).toBeDefined();
    });

    it('accepts resisted trigger and completed replacement', () => {
      const res = createHabitRecordSchema.parse({
        habitDefinitionId: validUUID,
        recordType: 'RESISTED_TRIGGER',
      });
      expect(res.recordType).toBe('RESISTED_TRIGGER');

      const repl = createHabitRecordSchema.parse({
        habitDefinitionId: validUUID,
        recordType: 'COMPLETED_REPLACEMENT',
      });
      expect(repl.recordType).toBe('COMPLETED_REPLACEMENT');
    });

    it('rejects invalid record types', () => {
      expect(() =>
        createHabitRecordSchema.parse({
          habitDefinitionId: validUUID,
          recordType: 'FAILED_STREAK' as any,
        })
      ).toThrow();
    });
  });
});
