// Life OS — Single Project Milestone Route Handlers
// Standards: FR-PROJ-002, FR-PROJ-005, NFR-SEC-003, NFR-VAL-001

import { updateMilestoneSchema } from '@lifeos/validation';
import { successResponse } from '../../../../../../lib/api/response';
import { validateJson } from '../../../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../../lib/services/base.service';
import { ProjectsService } from '../../../../../../lib/services/projects.service';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; milestoneId: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, updateMilestoneSchema);
  if (!validation.success) return validation.response;

  try {
    const { id, milestoneId } = await params;
    const milestone = await ProjectsService.updateMilestone(
      auth.user.id,
      id,
      milestoneId,
      validation.data
    );
    return successResponse(milestone, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; milestoneId: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id, milestoneId } = await params;
    await ProjectsService.deleteMilestone(auth.user.id, id, milestoneId);
    return successResponse({ deleted: true }, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
