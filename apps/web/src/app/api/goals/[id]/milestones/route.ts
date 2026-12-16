// Life OS — Goal Milestones Route Handler
// Standards: FR-GOAL-002, NFR-SEC-003

import { createGoalMilestoneSchema } from '@lifeos/validation';
import { successResponse } from '../../../../../lib/api/response';
import { validateJson } from '../../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../lib/services/base.service';
import { GoalsService } from '../../../../../lib/services/goals.service';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, createGoalMilestoneSchema);
  if (!validation.success) return validation.response;

  try {
    const { id } = await params;
    const milestone = await GoalsService.addMilestone(auth.user.id, id, validation.data);
    return successResponse(milestone, 201);
  } catch (error) {
    return handleServiceError(error);
  }
}
