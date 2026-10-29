// Life OS Mobile — Projects & Progress Calculation Tests
// Standards: FR-PROJ-001..007

import { describe, it, expect } from 'vitest';
import {
  calculateProjectProgress,
  PROJECT_STATUSES,
  type ProjectDto,
  type ProjectMilestone,
} from '@lifeos/contracts';
import en from '../src/locales/en.json';
import ar from '../src/locales/ar.json';

describe('Mobile Projects & Progress Tracking', () => {
  it('should calculate project progress dynamically based on linked task completion', () => {
    // 0 tasks, 0 milestones -> 0%
    expect(calculateProjectProgress(0, 0)).toBe(0);

    // 2 completed out of 4 tasks -> 50%
    expect(calculateProjectProgress(2, 4)).toBe(50);

    // 3 completed out of 4 tasks -> 75%
    expect(calculateProjectProgress(3, 4)).toBe(75);

    // 4 completed out of 4 tasks -> 100%
    expect(calculateProjectProgress(4, 4)).toBe(100);
  });

  it('should fall back to milestone completion when a project has zero tasks', () => {
    const milestones: Pick<ProjectMilestone, 'isCompleted'>[] = [
      { isCompleted: true },
      { isCompleted: false },
      { isCompleted: false },
      { isCompleted: false },
    ];

    // 1 of 4 milestones completed -> 25%
    expect(calculateProjectProgress(0, 0, milestones)).toBe(25);

    // 2 of 4 milestones completed -> 50%
    const updatedMilestones: { isCompleted: boolean }[] = [
      { isCompleted: true },
      { isCompleted: true },
      { isCompleted: false },
      { isCompleted: false },
    ];
    expect(calculateProjectProgress(0, 0, updatedMilestones)).toBe(50);
  });

  it('should support all standard project statuses', () => {
    expect(PROJECT_STATUSES).toContain('PLANNING');
    expect(PROJECT_STATUSES).toContain('ACTIVE');
    expect(PROJECT_STATUSES).toContain('ON_HOLD');
    expect(PROJECT_STATUSES).toContain('COMPLETED');
    expect(PROJECT_STATUSES).toContain('ARCHIVED');
  });

  it('should have complete localization for projects in English and Arabic', () => {
    expect(en.projects.title).toBe('Projects');
    expect(en.projects.newProject).toBe('New Project');
    expect(en.projects.milestones).toBe('Project Milestones');
    expect(ar.projects.title).toBeDefined();
    expect(ar.projects.newProject).toBeDefined();
  });
});
