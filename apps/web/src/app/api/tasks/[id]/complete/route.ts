// Life OS — Task Completion Route Handler
// Standards: FR-TASK-006, FR-TASK-007, NFR-SEC-003

import { successResponse } from '../../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../lib/services/base.service';
import { TasksService } from '../../../../../lib/services/tasks.service';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id } = await params;
    const result = await TasksService.completeTask(auth.user.id, id);
    return successResponse(result, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
