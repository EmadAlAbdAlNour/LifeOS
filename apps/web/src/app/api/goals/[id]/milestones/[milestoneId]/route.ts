// Life OS — Goal Milestone item handlers (Phase 0 parity with project milestones)
import { updateGoalMilestoneSchema } from '@lifeos/validation';
import { successResponse } from '../../../../../../lib/api/response';
import { validateJson } from '../../../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../../lib/services/base.service';
import { GoalsService } from '../../../../../../lib/services/goals.service';

type Params = { params: Promise<{ id: string; milestoneId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  const validation = await validateJson(request, updateGoalMilestoneSchema);
  if (!validation.success) return validation.response;
  try {
    const { id, milestoneId } = await params;
    const milestone = await GoalsService.updateMilestone(auth.user.id, id, milestoneId, validation.data);
    return successResponse(milestone, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  try {
    const { id, milestoneId } = await params;
    await GoalsService.deleteMilestone(auth.user.id, id, milestoneId);
    return successResponse({ deleted: true }, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
