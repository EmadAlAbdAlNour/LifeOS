// Life OS Mobile — Strategic Goals & Metric Progress Tests
// Standards: FR-GOAL-001..007

import { describe, it, expect } from 'vitest';
import {
  calculateNumericGoalProgress,
  GOAL_METRIC_TYPES,
  GOAL_STATUSES,
  GOAL_VELOCITY_STATUSES,
  type GoalDto,
} from '@lifeos/contracts';
import en from '../src/locales/en.json';
import ar from '../src/locales/ar.json';

describe('Mobile Goals & Strategic Target Tracking', () => {
  it('should calculate numeric goal progress accurately using the standard formula', () => {
    // Progress % = min(100, max(0, ((currentValue - initialValue) / (targetValue - initialValue)) * 100))

    // Initial state: 0 / 100 -> 0%
    expect(calculateNumericGoalProgress(0, 0, 100)).toBe(0);

    // Partial state: initial 10, current 35, target 60 -> ((35 - 10) / (60 - 10)) * 100 = 50%
    expect(calculateNumericGoalProgress(35, 10, 60)).toBe(50);

    // Target reached: 100 / 100 -> 100%
    expect(calculateNumericGoalProgress(100, 0, 100)).toBe(100);

    // Over target: 130 / 100 -> capped at 100%
    expect(calculateNumericGoalProgress(130, 0, 100)).toBe(100);

    // Below initial: 5 / 10 with target 50 -> floored at 0%
    expect(calculateNumericGoalProgress(5, 10, 50)).toBe(0);

    // Zero span edge case: initial === target
    expect(calculateNumericGoalProgress(10, 10, 10)).toBe(100);
    expect(calculateNumericGoalProgress(5, 10, 10)).toBe(0);
  });

  it('should support all standard goal metric types', () => {
    expect(GOAL_METRIC_TYPES).toContain('NUMERIC');
    expect(GOAL_METRIC_TYPES).toContain('TASK_AGGREGATE');
    expect(GOAL_METRIC_TYPES).toContain('HABIT_CONSISTENCY');
  });

  it('should support all standard goal statuses and velocity indicators', () => {
    expect(GOAL_STATUSES).toContain('ACTIVE');
    expect(GOAL_STATUSES).toContain('COMPLETED');
    expect(GOAL_STATUSES).toContain('ARCHIVED');

    expect(GOAL_VELOCITY_STATUSES).toContain('ON_TRACK');
    expect(GOAL_VELOCITY_STATUSES).toContain('AT_RISK');
    expect(GOAL_VELOCITY_STATUSES).toContain('BEHIND');
    expect(GOAL_VELOCITY_STATUSES).toContain('EXPIRED');
  });

  it('should have complete localization for goals in English and Arabic', () => {
    expect(en.goals.title).toBe('Goals');
    expect(en.goals.newGoal).toBe('New Goal');
    expect(en.goals.metricNumeric).toBe('Numeric Value');
    expect(ar.goals.title).toBeDefined();
    expect(ar.goals.newGoal).toBeDefined();
  });
});
