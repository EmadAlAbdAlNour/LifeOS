// Life OS — Single Checklist Item Route Handler
// Standards: FR-TASK-004, FR-TASK-008, NFR-SEC-003, NFR-VAL-001

import { updateChecklistItemSchema } from '@lifeos/validation';
import { successResponse } from '../../../../../../lib/api/response';
import { validateJson } from '../../../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../../lib/services/base.service';
import { TasksService } from '../../../../../../lib/services/tasks.service';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; itemId: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, updateChecklistItemSchema);
  if (!validation.success) return validation.response;

  try {
    const { id, itemId } = await params;
    const task = await TasksService.updateChecklistItem(auth.user.id, id, itemId, validation.data);
    return successResponse(task, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
