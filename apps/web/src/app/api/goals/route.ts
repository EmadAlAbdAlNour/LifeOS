// Life OS — Goals Collection Route Handlers
// Standards: FR-GOAL-001 through FR-GOAL-005, NFR-SEC-003

import { createGoalSchema, goalQueryFilterSchema } from '@lifeos/validation';
import { successResponse } from '../../../lib/api/response';
import { validateJson, validateQuery } from '../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../lib/auth/session';
import { handleServiceError } from '../../../lib/services/base.service';
import { GoalsService } from '../../../lib/services/goals.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const parsedFilter = validateQuery(request, goalQueryFilterSchema);
  if (!parsedFilter.success) return parsedFilter.response;

  try {
    const result = await GoalsService.listGoals(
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

  const validation = await validateJson(request, createGoalSchema);
  if (!validation.success) return validation.response;

  try {
    const goal = await GoalsService.createGoal(auth.user.id, validation.data);
    return successResponse(goal, 201);
  } catch (error) {
    return handleServiceError(error);
  }
}
