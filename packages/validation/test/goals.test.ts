import { describe, expect, it } from 'vitest';
import {
  createGoalMilestoneSchema,
  createGoalSchema,
  goalQueryFilterSchema,
  updateGoalSchema,
} from '../src/goals';

describe('Goal Validation Schemas (packages/validation)', () => {
  describe('createGoalSchema', () => {
    it('accepts NUMERIC goal with required targetValue', () => {
      const numeric = createGoalSchema.parse({
        title: 'Read 24 Books',
        metricType: 'NUMERIC',
        initialValue: 0,
        currentValue: 5,
        targetValue: 24,
        unit: 'books',
        targetDate: '2026-12-31',
      });
      expect(numeric.metricType).toBe('NUMERIC');
      expect(numeric.targetValue).toBe(24);
      expect(numeric.status).toBe('ACTIVE');
    });

    it('rejects NUMERIC goal if targetValue is missing or not a number', () => {
      expect(() =>
        createGoalSchema.parse({
          title: 'Save Money',
          metricType: 'NUMERIC',
          initialValue: 0,
        })
      ).toThrow(/VALIDATION_TARGET_VALUE_REQUIRED_FOR_NUMERIC_GOAL/);
    });

    it('accepts TASK_AGGREGATE and HABIT_CONSISTENCY goals without explicit numeric targetValue', () => {
      const taskAgg = createGoalSchema.parse({
        title: 'Launch V1 Platform',
        metricType: 'TASK_AGGREGATE',
      });
      expect(taskAgg.metricType).toBe('TASK_AGGREGATE');

      const habitCons = createGoalSchema.parse({
        title: 'Consistent Morning Exercise',
        metricType: 'HABIT_CONSISTENCY',
      });
      expect(habitCons.metricType).toBe('HABIT_CONSISTENCY');
    });

    it('accepts valid decreasing numeric goals (targetValue < initialValue)', () => {
      const decreasing = createGoalSchema.parse({
        title: 'Weight Reduction',
        metricType: 'NUMERIC',
        initialValue: 100,
        currentValue: 90,
        targetValue: 60,
        unit: 'kg',
      });
      expect(decreasing.initialValue).toBe(100);
      expect(decreasing.targetValue).toBe(60);
    });

    it('rejects NUMERIC goal when targetValue equals initialValue to prevent division by zero', () => {
      expect(() =>
        createGoalSchema.parse({
          title: 'Stagnant Goal',
          metricType: 'NUMERIC',
          initialValue: 10,
          targetValue: 10,
        })
      ).toThrow(/VALIDATION_TARGET_CANNOT_EQUAL_INITIAL/);
    });

    it('rejects invalid metric types and invalid status values', () => {
      expect(() =>
        createGoalSchema.parse({
          title: 'Goal',
          metricType: 'UNKNOWN_TYPE' as any,
        })
      ).toThrow();

      expect(() =>
        createGoalSchema.parse({
          title: 'Goal',
          metricType: 'TASK_AGGREGATE',
          status: 'PAUSED' as any,
        })
      ).toThrow();
    });
  });

  describe('updateGoalSchema & goalQueryFilterSchema', () => {
    it('allows partial goal updates', () => {
      const upd = updateGoalSchema.parse({
        currentValue: 12,
        status: 'COMPLETED',
      });
      expect(upd.currentValue).toBe(12);
      expect(upd.status).toBe('COMPLETED');
    });

    it('rejects goal update when both initialValue and targetValue are provided and equal', () => {
      expect(() =>
        updateGoalSchema.parse({
          initialValue: 50,
          targetValue: 50,
        })
      ).toThrow(/VALIDATION_TARGET_CANNOT_EQUAL_INITIAL/);
    });

    it('4. accepts partial update providing only targetValue (service layer merged-state responsibility)', () => {
      // Suppose stored goal has initialValue = 10, targetValue = 20.
      // Client sends partial update: { targetValue: 10 }.
      // Schema validation succeeds because initialValue is omitted from payload:
      const partial = updateGoalSchema.parse({ targetValue: 10 });
      expect(partial.targetValue).toBe(10);
      expect(partial.initialValue).toBeUndefined();
      // Future service layer: reads stored goal, computes mergedTarget === mergedInitial,
      // and rejects with VALIDATION_TARGET_CANNOT_EQUAL_INITIAL before saving.
    });

    it('5. accepts partial update providing only initialValue (service layer merged-state responsibility)', () => {
      // Suppose stored goal has initialValue = 10, targetValue = 20.
      // Client sends partial update: { initialValue: 20 }.
      // Schema validation succeeds because targetValue is omitted from payload:
      const partial = updateGoalSchema.parse({ initialValue: 20 });
      expect(partial.initialValue).toBe(20);
      expect(partial.targetValue).toBeUndefined();
      // Future service layer: reads stored goal, computes mergedTarget === mergedInitial,
      // and rejects with VALIDATION_TARGET_CANNOT_EQUAL_INITIAL before saving.
    });

    it('6. accepts valid partial updates that do not alter the initial/target relationship', () => {
      const partial = updateGoalSchema.parse({
        currentValue: 15,
        title: 'Updated Goal Title',
        unit: 'pages',
      });
      expect(partial.currentValue).toBe(15);
      expect(partial.title).toBe('Updated Goal Title');
      expect(partial.unit).toBe('pages');
      expect(partial.initialValue).toBeUndefined();
      expect(partial.targetValue).toBeUndefined();
    });

    it('validates goal query filters', () => {

      const filter = goalQueryFilterSchema.parse({
        metricType: 'NUMERIC',
        category: 'Personal Development',
        includeArchived: 'true',
      });
      expect(filter.metricType).toBe('NUMERIC');
      expect(filter.includeArchived).toBe(true);
    });
  });
});
