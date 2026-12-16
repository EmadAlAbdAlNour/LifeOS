// Life OS — Tasks Collection Route Handlers
// Standards: FR-TASK-001, FR-TASK-002, FR-TASK-003, FR-TASK-004, NFR-SEC-003

import { createTaskSchema, taskQueryFilterSchema } from '@lifeos/validation';
import { successResponse } from '../../../lib/api/response';
import { validateJson } from '../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../lib/auth/session';
import { handleServiceError } from '../../../lib/services/base.service';
import { TasksService } from '../../../lib/services/tasks.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const queryParams = Object.fromEntries(url.searchParams.entries());
  const parsedFilter = taskQueryFilterSchema.safeParse(queryParams);

  try {
    const result = await TasksService.listTasks(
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

  const validation = await validateJson(request, createTaskSchema);
  if (!validation.success) return validation.response;

  try {
    const task = await TasksService.createTask(auth.user.id, validation.data);
    return successResponse(task, 201);
  } catch (error) {
    return handleServiceError(error);
  }
}
