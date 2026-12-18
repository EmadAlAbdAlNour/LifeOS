// Life OS — Habits Collection Route Handlers
// Standards: FR-HABIT-001, FR-HABIT-002, FR-HABIT-003, FR-HABIT-015, NFR-SEC-003

import { createHabitDefinitionSchema, habitQueryFilterSchema } from '@lifeos/validation';
import { successResponse } from '../../../lib/api/response';
import { validateJson } from '../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../lib/auth/session';
import { handleServiceError } from '../../../lib/services/base.service';
import { HabitsService } from '../../../lib/services/habits.service';
import { resolveRequestTimeZone } from '../../../lib/timezone';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const queryParams = Object.fromEntries(url.searchParams.entries());
  const parsedFilter = habitQueryFilterSchema.safeParse(queryParams);

  try {
    const result = await HabitsService.listHabits(
      auth.user.id,
      parsedFilter.success ? parsedFilter.data : undefined,
      resolveRequestTimeZone(request)
    );
    return successResponse(result.items, 200, {
      page: result.page,
      limit: result.limit,
      total: result.total,
      hasMore: result.hasMore,
      disclaimers: HabitsService.MEDICAL_DISCLAIMER,
    });
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, createHabitDefinitionSchema);
  if (!validation.success) return validation.response;

  try {
    const habit = await HabitsService.createHabit(
      auth.user.id,
      validation.data,
      resolveRequestTimeZone(request)
    );
    return successResponse(habit, 201, {
      disclaimers: HabitsService.MEDICAL_DISCLAIMER,
    });
  } catch (error) {
    return handleServiceError(error);
  }
}
