// Life OS — Batch Notes Export Route Handler
// Standards: FR-NOTE-006, NFR-SEC-003

import { noteQueryFilterSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateQuery } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { NotesService } from '../../../../lib/services/notes.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const parsedFilter = validateQuery(request, noteQueryFilterSchema);
  if (!parsedFilter.success) return parsedFilter.response;

  try {
    const result = await NotesService.exportBatchNotes(
      auth.user.id,
      parsedFilter.data
    );
    return successResponse(result, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
