// Life OS — Habit Records Route Handlers
// Standards: FR-HABIT-006 through FR-HABIT-008, NFR-SEC-003

import { createHabitRecordSchema, habitRecordQueryFilterSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateJson, validateQuery } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { HabitsService } from '../../../../lib/services/habits.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const parsedFilter = validateQuery(request, habitRecordQueryFilterSchema);
  if (!parsedFilter.success) return parsedFilter.response;

  try {
    const result = await HabitsService.listRecords(
      auth.user.id,
      parsedFilter.data
    );
    return successResponse(result.items, 200, {
      page: result.page,
      limit: result.limit,
      total: result.total,
      hasMore: result.hasMore,
    });
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, createHabitRecordSchema);
  if (!validation.success) return validation.response;

  try {
    const record = await HabitsService.createRecord(auth.user.id, validation.data);
    return successResponse(record, 201);
  } catch (error) {
    return handleServiceError(error);
  }
}
