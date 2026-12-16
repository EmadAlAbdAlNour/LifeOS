// Life OS — Single Project Route Handlers
// Standards: FR-PROJ-001, FR-PROJ-006, FR-PROJ-007, NFR-SEC-003

import { updateProjectSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { ProjectsService } from '../../../../lib/services/projects.service';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id } = await params;
    const project = await ProjectsService.getProject(auth.user.id, id);
    return successResponse(project, 200);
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

  const validation = await validateJson(request, updateProjectSchema);
  if (!validation.success) return validation.response;

  try {
    const { id } = await params;
    const project = await ProjectsService.updateProject(auth.user.id, id, validation.data);
    return successResponse(project, 200);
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
    await ProjectsService.deleteProject(auth.user.id, id);
    return successResponse({ deleted: true }, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
