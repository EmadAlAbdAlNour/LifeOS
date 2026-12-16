// Life OS — Projects Collection Route Handlers
// Standards: FR-PROJ-001 through FR-PROJ-005, NFR-SEC-003

import { createProjectSchema, projectQueryFilterSchema } from '@lifeos/validation';
import { successResponse } from '../../../lib/api/response';
import { validateJson } from '../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../lib/auth/session';
import { handleServiceError } from '../../../lib/services/base.service';
import { ProjectsService } from '../../../lib/services/projects.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const queryParams = Object.fromEntries(url.searchParams.entries());
  const parsedFilter = projectQueryFilterSchema.safeParse(queryParams);

  try {
    const result = await ProjectsService.listProjects(
      auth.user.id,
      parsedFilter.success ? parsedFilter.data : undefined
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

  const validation = await validateJson(request, createProjectSchema);
  if (!validation.success) return validation.response;

  try {
    const project = await ProjectsService.createProject(auth.user.id, validation.data);
    return successResponse(project, 201);
  } catch (error) {
    return handleServiceError(error);
  }
}
