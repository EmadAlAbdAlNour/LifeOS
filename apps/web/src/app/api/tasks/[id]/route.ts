// Life OS — Single Task Route Handlers
// Standards: FR-TASK-001, FR-TASK-005, FR-TASK-008, NFR-SEC-003

import { updateTaskSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { TasksService } from '../../../../lib/services/tasks.service';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id } = await params;
    const task = await TasksService.getTask(auth.user.id, id);
    return successResponse(task, 200);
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

  const validation = await validateJson(request, updateTaskSchema);
  if (!validation.success) return validation.response;

  try {
    const { id } = await params;
    const task = await TasksService.updateTask(auth.user.id, id, validation.data);
    return successResponse(task, 200);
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
    await TasksService.deleteTask(auth.user.id, id);
    return successResponse({ deleted: true }, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
