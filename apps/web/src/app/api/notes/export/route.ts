// Life OS — Batch Notes Export Route Handler
// Standards: FR-NOTE-006, NFR-SEC-003

import { noteQueryFilterSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { NotesService } from '../../../../lib/services/notes.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const queryParams = Object.fromEntries(url.searchParams.entries());
  const parsedFilter = noteQueryFilterSchema.safeParse(queryParams);

  try {
    const result = await NotesService.exportBatchNotes(
      auth.user.id,
      parsedFilter.success ? parsedFilter.data : undefined
    );
    return successResponse(result, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
