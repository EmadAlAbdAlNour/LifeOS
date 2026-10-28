import { describe, expect, it } from 'vitest';
import {
  createMilestoneSchema,
  createProjectSchema,
  projectQueryFilterSchema,
  updateProjectSchema,
} from '../src/projects';

describe('Project Validation Schemas (packages/validation)', () => {
  describe('createProjectSchema', () => {
    it('accepts valid minimal project', () => {
      const proj = createProjectSchema.parse({
        name: 'Life OS Architecture',
      });
      expect(proj.name).toBe('Life OS Architecture');
      expect(proj.status).toBe('PLANNING');
      expect(proj.milestones).toEqual([]);
    });

    it('accepts project with milestones and metadata', () => {
      const proj = createProjectSchema.parse({
        name: 'Health Masterclass',
        description: 'Comprehensive health and fitness routine',
        status: 'ACTIVE',
        targetDate: '2026-12-31',
        colorTag: '#0066cc',
        iconTag: 'heart',
        milestones: [
          { title: 'Baseline Bloodwork', isCompleted: true, order: 0 },
          { title: 'Establish Nutrition Schedule', isCompleted: false, order: 1 },
        ],
      });
      expect(proj.status).toBe('ACTIVE');
      expect(proj.milestones.length).toBe(2);
      expect(proj.colorTag).toBe('#0066cc');
    });

    it('rejects invalid project status', () => {
      expect(() =>
        createProjectSchema.parse({ name: 'Project', status: 'INVALID' as any })
      ).toThrow();
    });

    it('rejects empty project names', () => {
      expect(() => createProjectSchema.parse({ name: '' })).toThrow();
      expect(() => createProjectSchema.parse({ name: '   ' })).toThrow();
    });

    it('strips extraneous unrecognized properties', () => {
      const parsed = createProjectSchema.parse({
        name: 'Clean Project',
        unrecognizedMeta: 'strip-me',
      } as any);
      expect((parsed as any).unrecognizedMeta).toBeUndefined();
    });
  });

  describe('createMilestoneSchema & updateMilestoneSchema', () => {
    it('validates milestone titles and defaults', () => {
      const ms = createMilestoneSchema.parse({
        title: 'Initial Alpha',
      });
      expect(ms.title).toBe('Initial Alpha');
      expect(ms.isCompleted).toBe(false);
      expect(ms.order).toBe(0);
    });
  });

  describe('updateProjectSchema & projectQueryFilterSchema', () => {
    it('allows partial project updates', () => {
      const upd = updateProjectSchema.parse({
        status: 'COMPLETED',
      });
      expect(upd.status).toBe('COMPLETED');
      expect(upd.name).toBeUndefined();
    });

    it('validates query filter params', () => {
      const filter = projectQueryFilterSchema.parse({
        status: 'ACTIVE',
        includeArchived: 'false',
      });
      expect(filter.status).toBe('ACTIVE');
      expect(filter.includeArchived).toBe(false);
    });
  });
});
