// Life OS — Notes Routes & Single Parent & Cross-User Security Test Suite
// Standards: FR-NOTE-001..006, NFR-SEC-003, NFR-VAL-001..003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db } from '@lifeos/database';
import { USER_A, USER_B, createAuthenticatedRequest } from '../helpers/test-auth';
import { GET as getNotes, POST as postNotes } from '../../src/app/api/notes/route';
import { GET as getNote, DELETE as deleteNote } from '../../src/app/api/notes/[id]/route';
import { GET as exportNoteMarkdown } from '../../src/app/api/notes/[id]/export/route';
import { GET as exportBatchNotes } from '../../src/app/api/notes/export/route';

vi.mock('@lifeos/database', () => {
  return {
    db: {
      note: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
      },
      task: {
        findFirst: vi.fn(),
      },
      project: {
        findFirst: vi.fn(),
      },
      goal: {
        findFirst: vi.fn(),
      },
      habitDefinition: {
        findFirst: vi.fn(),
      },
    },
  };
});

describe('Notes API Routes & Relational Integrity', () => {
  const noteId = 'e1111111-1111-4111-8111-111111111111';
  const taskId = 'a1111111-1111-4111-8111-111111111111';
  const projectId = 'b2222222-2222-4222-8222-222222222222';

  const mockDbNote = {
    id: noteId,
    userId: USER_A.id,
    title: 'Architecture Review',
    content: '# Architecture\nDeterministic backend with no AI services.',
    tags: ['architecture', 'backend'],
    taskId,
    projectId: null,
    goalId: null,
    habitDefinitionId: null,
    detachedParentTitle: null,
    detachedAt: null,
    detachedParentType: null,
    isPinned: true,
    isArchived: false,
    createdAt: new Date('2026-10-29T00:00:00.000Z'),
    updatedAt: new Date('2026-10-29T00:00:00.000Z'),
  };

  const mockDetachedNote = {
    ...mockDbNote,
    id: 'e2222222-2222-4222-8222-222222222222',
    taskId: null,
    detachedParentTitle: 'Deleted Phase 4 Task',
    detachedParentType: 'TASK',
    detachedAt: new Date('2026-10-29T00:00:00.000Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/notes & Detachment Audit Inspection', () => {
    it('lists notes and preserves detached parent audit metadata', async () => {
      vi.mocked(db.note.findMany).mockResolvedValueOnce([mockDetachedNote as any]);
      vi.mocked(db.note.count).mockResolvedValueOnce(1);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/notes', USER_A);
      const res = await getNotes(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data[0].detachedParentTitle).toBe('Deleted Phase 4 Task');
      expect(json.data[0].detachedParentType).toBe('TASK');
      expect(json.data[0].detachedAt).toBeDefined();
    });

    it('returns 404 for note belonging to another user', async () => {
      vi.mocked(db.note.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/notes/${noteId}`, USER_B);
      const res = await getNote(req, { params: Promise.resolve({ id: noteId }) });
      const json = await res.json();

      expect(res.status).toBe(404);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/notes & Single-Parent Constraint & Cross-User Security', () => {
    it('creates note attached to a single valid task belonging to user', async () => {
      vi.mocked(db.task.findFirst).mockResolvedValueOnce({ id: taskId, userId: USER_A.id } as any);
      vi.mocked(db.note.create).mockResolvedValueOnce(mockDbNote as any);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/notes', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Architecture Review',
          content: '# Architecture\nDeterministic backend with no AI services.',
          parentType: 'TASK',
          taskId,
          tags: ['architecture', 'backend'],
        }),
      });

      const res = await postNotes(req);
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.success).toBe(true);
      expect(json.data.taskId).toBe(taskId);
    });

    it('rejects multiple parent entity assignment with 400 VALIDATION_ERROR', async () => {
      const req = await createAuthenticatedRequest('http://localhost:3000/api/notes', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Invalid Multiple Parents',
          taskId,
          projectId, // Both taskId and projectId specified!
        }),
      });

      const res = await postNotes(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error.details?.[0].messageKey).toBe('VALIDATION_NOTE_MULTIPLE_PARENTS');
    });

    it('rejects cross-user task linking with 400 VALIDATION_ERROR', async () => {
      vi.mocked(db.task.findFirst).mockResolvedValueOnce(null); // not found under USER_A

      const req = await createAuthenticatedRequest('http://localhost:3000/api/notes', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Malicious Note',
          parentType: 'TASK',
          taskId, // belongs to User B
        }),
      });

      const res = await postNotes(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error.message).toContain('Referenced task not found or belongs to another user');
    });
  });

  describe('GET /api/notes/[id]/export Markdown Export', () => {
    it('exports single note as markdown with YAML frontmatter', async () => {
      vi.mocked(db.note.findFirst).mockResolvedValueOnce(mockDbNote as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/notes/${noteId}/export`, USER_A);
      const res = await exportNoteMarkdown(req, { params: Promise.resolve({ id: noteId }) });
      const text = await res.text();

      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/markdown');
      expect(res.headers.get('content-disposition')).toContain('attachment; filename=');
      expect(text).toContain('title: "Architecture Review"');
      expect(text).toContain('# Architecture');
    });

    it('exports a note whose title is Arabic instead of failing on the header', async () => {
      vi.mocked(db.note.findFirst).mockResolvedValueOnce({
        ...mockDbNote,
        title: 'ملاحظة اختبار',
      } as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/notes/${noteId}/export`, USER_A);
      const res = await exportNoteMarkdown(req, { params: Promise.resolve({ id: noteId }) });
      const disposition = res.headers.get('content-disposition') ?? '';
      const text = await res.text();

      expect(res.status).toBe(200);
      expect(disposition).toMatch(/^[\x20-\x7E]+$/);
      expect(disposition).toContain("filename*=UTF-8''");
      expect(decodeURIComponent(disposition.split("filename*=UTF-8''")[1])).toContain('ملاحظة');
      expect(text).toContain('# Architecture');
    });

    it('exports batch notes matching query filter', async () => {
      vi.mocked(db.note.findMany).mockResolvedValueOnce([mockDbNote as any]);
      vi.mocked(db.note.count).mockResolvedValueOnce(1);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/notes/export', USER_A);
      const res = await exportBatchNotes(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.notes).toHaveLength(1);
      expect(json.data.notes[0].markdown).toContain('title: "Architecture Review"');
    });
  });

  describe('DELETE /api/notes/[id]', () => {
    it('deletes note successfully', async () => {
      vi.mocked(db.note.findFirst).mockResolvedValueOnce(mockDbNote as any);
      vi.mocked(db.note.delete).mockResolvedValueOnce(mockDbNote as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/notes/${noteId}`, USER_A, {
        method: 'DELETE',
      });

      const res = await deleteNote(req, { params: Promise.resolve({ id: noteId }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(db.note.delete).toHaveBeenCalledWith({ where: { id: noteId } });
    });
  });
});
