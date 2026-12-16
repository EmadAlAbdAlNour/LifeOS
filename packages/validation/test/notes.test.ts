import { describe, expect, it } from 'vitest';
import { createNoteSchema, noteQueryFilterSchema, updateNoteSchema } from '../src/notes';

describe('Notes Validation Schemas (packages/validation)', () => {
  const validUUID = 'd3eebc99-9c0b-4ef8-bb6d-6bb9bd380a44';

  describe('createNoteSchema', () => {
    it('accepts standalone unlinked note', () => {
      const note = createNoteSchema.parse({
        title: 'Weekly Reflections',
        content: '# Reflections\n\n- Key learnings from Phase 2',
        tags: ['journal', 'review'],
      });
      expect(note.title).toBe('Weekly Reflections');
      expect(note.tags).toEqual(['journal', 'review']);
      expect(note.isPinned).toBe(false);
      expect(note.taskId).toBeUndefined();
    });

    it('accepts notes with explicit entity foreign key linking and matching parentType (FR-NOTE-002)', () => {
      const taskNote = createNoteSchema.parse({
        title: 'Task Implementation Notes',
        content: 'Checklist details',
        parentType: 'TASK',
        taskId: validUUID,
      });
      expect(taskNote.parentType).toBe('TASK');
      expect(taskNote.taskId).toBe(validUUID);

      const projNote = createNoteSchema.parse({
        title: 'Project Architecture Notes',
        parentType: 'PROJECT',
        projectId: validUUID,
      });
      expect(projNote.parentType).toBe('PROJECT');
      expect(projNote.projectId).toBe(validUUID);

      const goalNote = createNoteSchema.parse({
        title: 'Goal Milestones',
        parentType: 'GOAL',
        goalId: validUUID,
      });
      expect(goalNote.parentType).toBe('GOAL');
      expect(goalNote.goalId).toBe(validUUID);

      const habitNote = createNoteSchema.parse({
        title: 'Habit Replacement Observations',
        parentType: 'HABIT',
        habitDefinitionId: validUUID,
      });
      expect(habitNote.parentType).toBe('HABIT');
      expect(habitNote.habitDefinitionId).toBe(validUUID);
    });

    it('accepts explicitly unlinked notes with null parent fields', () => {
      const unlinked = createNoteSchema.parse({
        title: 'Detached / Unlinked Note',
        parentType: null,
        taskId: null,
        projectId: null,
        goalId: null,
        habitDefinitionId: null,
      });
      expect(unlinked.title).toBe('Detached / Unlinked Note');
      expect(unlinked.parentType).toBeNull();
      expect(unlinked.taskId).toBeNull();
    });

    it('rejects notes with mismatched parentType and parent ID', () => {
      // TASK type with projectId
      expect(() =>
        createNoteSchema.parse({
          title: 'Mismatch Task/Project',
          parentType: 'TASK',
          projectId: validUUID,
        })
      ).toThrow(/VALIDATION_NOTE_PARENT_TYPE_MISMATCH/);

      // GOAL type with taskId
      expect(() =>
        createNoteSchema.parse({
          title: 'Mismatch Goal/Task',
          parentType: 'GOAL',
          taskId: validUUID,
        })
      ).toThrow(/VALIDATION_NOTE_PARENT_TYPE_MISMATCH/);

      // HABIT type with no parent ID
      expect(() =>
        createNoteSchema.parse({
          title: 'Mismatch Habit No ID',
          parentType: 'HABIT',
        })
      ).toThrow(/VALIDATION_NOTE_PARENT_TYPE_MISMATCH/);

      // parentType: null while taskId is set
      expect(() =>
        createNoteSchema.parse({
          title: 'Mismatch Null Type with Task ID',
          parentType: null,
          taskId: validUUID,
        })
      ).toThrow(/VALIDATION_NOTE_PARENT_TYPE_MISMATCH/);
    });

    it('rejects notes referencing multiple parent entities simultaneously', () => {
      // Both taskId and projectId
      expect(() =>
        createNoteSchema.parse({
          title: 'Dual Parent Task/Project',
          taskId: validUUID,
          projectId: validUUID,
        })
      ).toThrow(/VALIDATION_NOTE_MULTIPLE_PARENTS/);

      // Both goalId and habitDefinitionId
      expect(() =>
        createNoteSchema.parse({
          title: 'Dual Parent Goal/Habit',
          parentType: 'GOAL',
          goalId: validUUID,
          habitDefinitionId: validUUID,
        })
      ).toThrow(/VALIDATION_NOTE_MULTIPLE_PARENTS/);
    });

    it('strips unexpected parent entity fields (NFR-VAL-002)', () => {
      const parsed = createNoteSchema.parse({
        title: 'Note with Unexpected Parent',
        customEntityId: validUUID,
        isAdmin: true,
      });
      expect((parsed as any).customEntityId).toBeUndefined();
      expect((parsed as any).isAdmin).toBeUndefined();
    });

    it('rejects notes with empty titles', () => {
      expect(() => createNoteSchema.parse({ title: '' })).toThrow();
      expect(() => createNoteSchema.parse({ title: '   ' })).toThrow();
    });
  });

  describe('updateNoteSchema: Partial-Update Semantics & Parent Association Boundaries', () => {
    it('1. accepts updating only the note title without changing its parent relationship', () => {
      const upd = updateNoteSchema.parse({
        title: 'Revised Reflection Title',
      });
      expect(upd.title).toBe('Revised Reflection Title');
      expect(upd.parentType).toBeUndefined();
      expect(upd.taskId).toBeUndefined();
      expect(upd.projectId).toBeUndefined();
      expect(upd.goalId).toBeUndefined();
      expect(upd.habitDefinitionId).toBeUndefined();
    });

    it('2. accepts detaching a note by setting parentType and parent ID to null', () => {
      const upd = updateNoteSchema.parse({
        parentType: null,
        taskId: null,
      });
      expect(upd.parentType).toBeNull();
      expect(upd.taskId).toBeNull();
    });

    it('3. accepts changing note parent from task to project in the update payload', () => {
      const upd = updateNoteSchema.parse({
        parentType: 'PROJECT',
        projectId: validUUID,
      });
      expect(upd.parentType).toBe('PROJECT');
      expect(upd.projectId).toBe(validUUID);
      // Service layer responsibility: The future service layer must nullify the previous taskId
      // in the database to satisfy the PostgreSQL single-parent CHECK constraint.
    });

    it('4. rejects updating parentType without providing a corresponding parent ID', () => {
      expect(() =>
        updateNoteSchema.parse({
          parentType: 'TASK',
        })
      ).toThrow(/VALIDATION_NOTE_PARENT_TYPE_MISMATCH/);

      expect(() =>
        updateNoteSchema.parse({
          parentType: 'PROJECT',
        })
      ).toThrow(/VALIDATION_NOTE_PARENT_TYPE_MISMATCH/);

      expect(() =>
        updateNoteSchema.parse({
          parentType: 'GOAL',
        })
      ).toThrow(/VALIDATION_NOTE_PARENT_TYPE_MISMATCH/);

      expect(() =>
        updateNoteSchema.parse({
          parentType: 'HABIT',
        })
      ).toThrow(/VALIDATION_NOTE_PARENT_TYPE_MISMATCH/);
    });

    it('5. rejects providing multiple parent IDs in update payload', () => {
      expect(() =>
        updateNoteSchema.parse({
          taskId: validUUID,
          projectId: validUUID,
        })
      ).toThrow(/VALIDATION_NOTE_MULTIPLE_PARENTS/);

      expect(() =>
        updateNoteSchema.parse({
          goalId: validUUID,
          habitDefinitionId: validUUID,
        })
      ).toThrow(/VALIDATION_NOTE_MULTIPLE_PARENTS/);
    });

    it('6. rejects providing a parent ID inconsistent with parentType in update payload', () => {
      expect(() =>
        updateNoteSchema.parse({
          parentType: 'TASK',
          projectId: validUUID,
        })
      ).toThrow(/VALIDATION_NOTE_PARENT_TYPE_MISMATCH/);

      expect(() =>
        updateNoteSchema.parse({
          parentType: 'GOAL',
          habitDefinitionId: validUUID,
        })
      ).toThrow(/VALIDATION_NOTE_PARENT_TYPE_MISMATCH/);

      expect(() =>
        updateNoteSchema.parse({
          parentType: null,
          taskId: validUUID,
        })
      ).toThrow(/VALIDATION_NOTE_PARENT_TYPE_MISMATCH/);
    });

    it('accepts partial note update with tags and isPinned flags', () => {
      const upd = updateNoteSchema.parse({
        isPinned: true,
        tags: ['archived-tag'],
      });
      expect(upd.isPinned).toBe(true);
      expect(upd.tags).toEqual(['archived-tag']);
    });

    it('validates note query filters', () => {
      const filter = noteQueryFilterSchema.parse({
        search: 'architecture',
        tag: 'review',
        unlinkedOnly: 'true',
      });
      expect(filter.search).toBe('architecture');
      expect(filter.unlinkedOnly).toBe(true);
    });
  });
});


