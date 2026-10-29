// Life OS — Single Goal Route Handlers
// Standards: FR-GOAL-001, FR-GOAL-006, FR-GOAL-007, NFR-SEC-003

import { updateGoalSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { GoalsService } from '../../../../lib/services/goals.service';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id } = await params;
    const goal = await GoalsService.getGoal(auth.user.id, id);
    return successResponse(goal, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, updateGoalSchema);
  if (!validation.success) return validation.response;

  try {
    const { id } = await params;
    const goal = await GoalsService.updateGoal(auth.user.id, id, validation.data);
    return successResponse(goal, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id } = await params;
    await GoalsService.deleteGoal(auth.user.id, id);
    return successResponse({ deleted: true }, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
