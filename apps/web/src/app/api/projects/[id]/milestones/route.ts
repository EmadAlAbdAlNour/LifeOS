// Life OS — Project Milestones Collection Route Handler
// Standards: FR-PROJ-002, NFR-SEC-003

import { createMilestoneSchema } from '@lifeos/validation';
import { successResponse } from '../../../../../lib/api/response';
import { validateJson } from '../../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../lib/services/base.service';
import { ProjectsService } from '../../../../../lib/services/projects.service';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, createMilestoneSchema);
  if (!validation.success) return validation.response;

  try {
    const { id } = await params;
    const milestone = await ProjectsService.addMilestone(auth.user.id, id, validation.data);
    return successResponse(milestone, 201);
  } catch (error) {
    return handleServiceError(error);
  }
}
