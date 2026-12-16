import { describe, expect, it } from 'vitest';
import { calculateNumericGoalProgress } from '../src/goals/types';
import { calculateProjectProgress } from '../src/projects/types';

describe('Domain Calculation Formulas (packages/contracts)', () => {
  describe('Project Progress Formula (FR-PROJ-005)', () => {
    it('calculates (completed / total) * 100 correctly', () => {
      expect(calculateProjectProgress(5, 10)).toBe(50);
      expect(calculateProjectProgress(1, 3)).toBe(33);
      expect(calculateProjectProgress(10, 10)).toBe(100);
      expect(calculateProjectProgress(0, 10)).toBe(0);
    });

    it('handles projects with 0 tasks and milestone fallback', () => {
      // 0 tasks, no milestones -> 0%
      expect(calculateProjectProgress(0, 0)).toBe(0);

      // 0 tasks, with milestones
      const milestones = [
        { isCompleted: true },
        { isCompleted: false },
        { isCompleted: false },
      ];
      expect(calculateProjectProgress(0, 0, milestones)).toBe(33);

      const allCompletedMilestones = [
        { isCompleted: true },
        { isCompleted: true },
      ];
      expect(calculateProjectProgress(0, 0, allCompletedMilestones)).toBe(100);
    });
  });

  describe('Numeric Goal Progress Formula (FR-GOAL-003)', () => {
    it('calculates deterministic progress for a normal increasing goal', () => {
      // initial = 0, current = 50, target = 100 -> 50%
      expect(calculateNumericGoalProgress(50, 0, 100)).toBe(50);

      // initial = 100, current = 150, target = 200 -> 50%
      expect(calculateNumericGoalProgress(150, 100, 200)).toBe(50);

      // current at start value: initial = 10, current = 10, target = 20 -> 0%
      expect(calculateNumericGoalProgress(10, 10, 20)).toBe(0);

      // current at target: initial = 0, current = 100, target = 100 -> 100%
      expect(calculateNumericGoalProgress(100, 0, 100)).toBe(100);

      // current below starting value (clamped to 0%): initial = 50, current = 30, target = 100 -> 0%
      expect(calculateNumericGoalProgress(30, 50, 100)).toBe(0);

      // current surpassed target (clamped to 100%): initial = 0, current = 125, target = 100 -> 100%
      expect(calculateNumericGoalProgress(125, 0, 100)).toBe(100);
    });

    it('calculates deterministic progress for a decreasing goal (target < initial)', () => {
      // Weight loss example: initial = 100kg, target = 60kg (span = -40kg)
      // current halfway (80kg): ((80 - 100) / -40) * 100 = 50%
      expect(calculateNumericGoalProgress(80, 100, 60)).toBe(50);

      // current at start value (100kg) -> 0%
      expect(calculateNumericGoalProgress(100, 100, 60)).toBe(0);

      // current above start (110kg, worse than start) -> clamped to 0%
      expect(calculateNumericGoalProgress(110, 100, 60)).toBe(0);

      // current at target (60kg) -> 100%
      expect(calculateNumericGoalProgress(60, 100, 60)).toBe(100);

      // current surpassed target (50kg) -> clamped to 100%
      expect(calculateNumericGoalProgress(50, 100, 60)).toBe(100);
    });

    it('safely handles division by zero when targetValue == initialValue', () => {
      expect(calculateNumericGoalProgress(10, 10, 10)).toBe(100);
      expect(calculateNumericGoalProgress(5, 10, 10)).toBe(0);
    });
  });
});

