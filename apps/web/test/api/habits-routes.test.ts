// Life OS — Habit Routes & Non-Punitive Analytics & Cross-User Security Test Suite
// Standards: FR-HABIT-001..015, AGENTS.md §4, NFR-SEC-003, NFR-VAL-001..003

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db } from '@lifeos/database';
import { USER_A, USER_B, createAuthenticatedRequest } from '../helpers/test-auth';
import { GET as getHabits, POST as postHabits } from '../../src/app/api/habits/route';
import { GET as getHabit, PATCH as patchHabit, DELETE as deleteHabit } from '../../src/app/api/habits/[id]/route';
import { POST as postRecord } from '../../src/app/api/habits/records/route';

vi.mock('@lifeos/database', () => {
  return {
    db: {
      habitDefinition: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
      },
      habitSchedule: {
        upsert: vi.fn(),
      },
      habitRecord: {
        create: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
      },
      note: {
        updateMany: vi.fn(),
      },
      userPreferences: {
        findUnique: vi.fn(),
      },
    },
  };
});

describe('Habits API Routes & Analytics', () => {
  const habitId = 'c1111111-1111-4111-8111-111111111111';
  const replacementHabitId = 'c2222222-2222-4222-8222-222222222222';

  const mockDbHabit = {
    id: habitId,
    userId: USER_A.id,
    title: 'Late Night Screen Time',
    type: 'UNWANTED',
    desiredOutcome: 'Better sleep quality',
    cues: 'Boredom after 11 PM',
    consequences: 'Tired next morning',
    replacementHabitId: null,
    isArchived: false,
    isPaused: false,
    createdAt: new Date('2026-10-01T00:00:00.000Z'),
    updatedAt: new Date('2026-10-01T00:00:00.000Z'),
    schedule: {
      id: 'sch-1',
      habitDefinitionId: habitId,
      frequency: 'DAILY',
      targetDaysOfWeek: [],
      targetCountPerPeriod: null,
      preferredTimeOfDay: 'NIGHT',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    records: [
      {
        id: 'r1',
        habitDefinitionId: habitId,
        userId: USER_A.id,
        timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        recordType: 'RESISTED_TRIGGER',
        emotionalState: 'Calm',
        contextNote: 'Read a book instead',
        recoveryAction: null,
        createdAt: new Date(),
      },
      {
        id: 'r2',
        habitDefinitionId: habitId,
        userId: USER_A.id,
        timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        recordType: 'SLIP',
        emotionalState: 'Stressed',
        contextNote: 'Browsed phone until midnight',
        recoveryAction: 'Keep phone outside bedroom',
        createdAt: new Date(),
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // Habit serialization resolves "today" in the user's stored timezone.
    vi.mocked(db.userPreferences.findUnique).mockResolvedValue({
      timezone: 'Africa/Cairo',
    } as never);
  });

  describe('GET /api/habits & Medical Disclaimers', () => {
    it('returns habits with rolling trends and bilingual medical disclaimers', async () => {
      vi.mocked(db.habitDefinition.findMany).mockResolvedValueOnce([mockDbHabit as any]);
      vi.mocked(db.habitDefinition.count).mockResolvedValueOnce(1);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/habits', USER_A);
      const res = await getHabits(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data[0].id).toBe(habitId);
      // Non-punitive rolling consistency: 1 completion day out of 7 = 14%
      expect(json.data[0].trends.consistency7Days).toBeGreaterThan(0);
      // Resilience: 1 resisted / 2 trigger exposures = 50%
      expect(json.data[0].trends.triggerResiliencePercentage).toBe(50);
      expect(json.data[0].trends.slipsCount).toBe(1);

      // Verify mandatory bilingual medical disclaimers (FR-HABIT-015)
      expect(json.meta.disclaimers.en).toContain('Life OS is a personal habit and productivity tool');
      expect(json.meta.disclaimers.ar).toContain('لايف أو إس هو أداة شخصية لإدارة العادات');
    });

    it('returns 404 for habit belonging to another user', async () => {
      vi.mocked(db.habitDefinition.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/habits/${habitId}`, USER_B);
      const res = await getHabit(req, { params: Promise.resolve({ id: habitId }) });
      const json = await res.json();

      expect(res.status).toBe(404);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/habits & Cross-User Security', () => {
    it('creates habit and schedule successfully', async () => {
      vi.mocked(db.habitDefinition.create).mockResolvedValueOnce(mockDbHabit as any);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/habits', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Late Night Screen Time',
          type: 'UNWANTED',
          desiredOutcome: 'Better sleep quality',
          schedule: {
            frequency: 'DAILY',
            preferredTimeOfDay: 'NIGHT',
          },
        }),
      });

      const res = await postHabits(req);
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.success).toBe(true);
      expect(json.data.title).toBe('Late Night Screen Time');
      expect(json.meta.disclaimers.en).toBeDefined();
    });

    it('rejects cross-user replacement habit linking with 400 VALIDATION_ERROR', async () => {
      vi.mocked(db.habitDefinition.findFirst).mockResolvedValueOnce(null); // not found under USER_A

      const req = await createAuthenticatedRequest('http://localhost:3000/api/habits', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Unwanted Habit',
          type: 'UNWANTED',
          replacementHabitId, // belongs to User B
        }),
      });

      const res = await postHabits(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error.message).toContain('Replacement habit not found or belongs to another user');
    });
  });

  describe('GET & PATCH /api/habits/[id]', () => {
    it('retrieves habit by ID with medical disclaimers in response metadata', async () => {
      vi.mocked(db.habitDefinition.findFirst).mockResolvedValueOnce({
        ...mockDbHabit,
        schedule: mockDbHabit.schedule,
        records: [],
      } as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/habits/${habitId}`, USER_A);
      const res = await getHabit(req, { params: Promise.resolve({ id: habitId }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.id).toBe(habitId);
      expect(json.meta.disclaimers.en).toBeDefined();
      expect(json.meta.disclaimers.ar).toBeDefined();
    });

    it('updates habit definition and schedule with valid payload', async () => {
      vi.mocked(db.habitDefinition.findFirst)
        .mockResolvedValueOnce(mockDbHabit as any) // existing lookup in updateHabit
        .mockResolvedValueOnce({ ...mockDbHabit, title: 'Updated Screen Time', records: [] } as any); // getHabit lookup after update
      vi.mocked(db.habitDefinition.update).mockResolvedValueOnce({ ...mockDbHabit, title: 'Updated Screen Time' } as any);
      vi.mocked(db.habitSchedule.upsert).mockResolvedValueOnce({ ...mockDbHabit.schedule } as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/habits/${habitId}`, USER_A, {
        method: 'PATCH',
        body: JSON.stringify({
          title: 'Updated Screen Time',
          schedule: {
            frequency: 'DAILY',
          },
        }),
      });

      const res = await patchHabit(req, { params: Promise.resolve({ id: habitId }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.title).toBe('Updated Screen Time');
      expect(db.habitDefinition.update).toHaveBeenCalled();
    });

    it('returns 404 when GET habit does not exist', async () => {
      vi.mocked(db.habitDefinition.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/habits/${habitId}`, USER_A);
      const res = await getHabit(req, { params: Promise.resolve({ id: habitId }) });
      const json = await res.json();

      expect(res.status).toBe(404);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('NOT_FOUND');
    });

    it('returns 404 when PATCH habit does not exist', async () => {
      vi.mocked(db.habitDefinition.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/habits/${habitId}`, USER_A, {
        method: 'PATCH',
        body: JSON.stringify({ title: 'New Title' }),
      });
      const res = await patchHabit(req, { params: Promise.resolve({ id: habitId }) });
      const json = await res.json();

      expect(res.status).toBe(404);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('NOT_FOUND');
    });

    it('returns 400 when PATCH specifies a cross-user replacement habit', async () => {
      vi.mocked(db.habitDefinition.findFirst)
        .mockResolvedValueOnce(mockDbHabit as any) // existing found
        .mockResolvedValueOnce(null); // replacement not found under user

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/habits/${habitId}`, USER_A, {
        method: 'PATCH',
        body: JSON.stringify({ replacementHabitId }),
      });
      const res = await patchHabit(req, { params: Promise.resolve({ id: habitId }) });
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error.message).toContain('Replacement habit not found or belongs to another user');
    });
  });

  describe('DELETE /api/habits/[id] non-destructive note detachment', () => {
    it('returns 404 when DELETE habit does not exist', async () => {
      vi.mocked(db.habitDefinition.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/habits/${habitId}`, USER_A, {
        method: 'DELETE',
      });
      const res = await deleteHabit(req, { params: Promise.resolve({ id: habitId }) });
      const json = await res.json();

      expect(res.status).toBe(404);
      expect(json.success).toBe(false);
    });

    it('detaches notes before deleting habit', async () => {
      vi.mocked(db.habitDefinition.findFirst).mockResolvedValueOnce(mockDbHabit as any);
      vi.mocked(db.note.updateMany).mockResolvedValueOnce({ count: 1 } as any);
      vi.mocked(db.habitDefinition.delete).mockResolvedValueOnce(mockDbHabit as any);

      const req = await createAuthenticatedRequest(`http://localhost:3000/api/habits/${habitId}`, USER_A, {
        method: 'DELETE',
      });

      const res = await deleteHabit(req, { params: Promise.resolve({ id: habitId }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(db.note.updateMany).toHaveBeenCalledWith({
        where: { habitDefinitionId: habitId, userId: USER_A.id },
        data: expect.objectContaining({
          detachedParentTitle: 'Late Night Screen Time',
          detachedParentType: 'HABIT',
          habitDefinitionId: null,
        }),
      });
      expect(db.habitDefinition.delete).toHaveBeenCalledWith({ where: { id: habitId } });
    });
  });

  describe('POST & GET /api/habits/records', () => {
    it('logs a constructive slip record with reflection and without punitive resets', async () => {
      vi.mocked(db.habitDefinition.findFirst).mockResolvedValueOnce(mockDbHabit as any);
      vi.mocked(db.habitRecord.create).mockResolvedValueOnce({
        id: 'r-slip',
        habitDefinitionId: habitId,
        userId: USER_A.id,
        timestamp: new Date(),
        recordType: 'SLIP',
        emotionalState: 'Tired',
        contextNote: 'Late deadline pressure',
        recoveryAction: 'Will put phone in living room before 10 PM',
        createdAt: new Date(),
      } as any);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/habits/records', USER_A, {
        method: 'POST',
        body: JSON.stringify({
          habitDefinitionId: habitId,
          recordType: 'SLIP',
          emotionalState: 'Tired',
          contextNote: 'Late deadline pressure',
          recoveryAction: 'Will put phone in living room before 10 PM',
        }),
      });

      const res = await postRecord(req);
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.success).toBe(true);
      expect(json.data.recordType).toBe('SLIP');
      expect(json.data.recoveryAction).toBe('Will put phone in living room before 10 PM');
    });

    it('rejects recording check-in for habit belonging to another user', async () => {
      vi.mocked(db.habitDefinition.findFirst).mockResolvedValueOnce(null);

      const req = await createAuthenticatedRequest('http://localhost:3000/api/habits/records', USER_B, {
        method: 'POST',
        body: JSON.stringify({
          habitDefinitionId: habitId,
          recordType: 'REGULAR_COMPLETION',
        }),
      });

      const res = await postRecord(req);
      const json = await res.json();

      expect(res.status).toBe(404);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('NOT_FOUND');
    });
  });
});
