// Life OS — Notes Collection Route Handlers
// Standards: FR-NOTE-001 through FR-NOTE-004, NFR-SEC-003

import { createNoteSchema, noteQueryFilterSchema } from '@lifeos/validation';
import { successResponse } from '../../../lib/api/response';
import { validateJson, validateQuery } from '../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../lib/auth/session';
import { handleServiceError } from '../../../lib/services/base.service';
import { NotesService } from '../../../lib/services/notes.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const parsedFilter = validateQuery(request, noteQueryFilterSchema);
  if (!parsedFilter.success) return parsedFilter.response;

  try {
    const result = await NotesService.listNotes(
      auth.user.id,
      parsedFilter.data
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

  const validation = await validateJson(request, createNoteSchema);
  if (!validation.success) return validation.response;

  try {
    const note = await NotesService.createNote(auth.user.id, validation.data);
    return successResponse(note, 201);
  } catch (error) {
    return handleServiceError(error);
  }
}
