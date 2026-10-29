// Life OS — Single Note Route Handlers
// Standards: FR-NOTE-001, FR-NOTE-005, NFR-SEC-003

import { updateNoteSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { NotesService } from '../../../../lib/services/notes.service';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id } = await params;
    const note = await NotesService.getNote(auth.user.id, id);
    return successResponse(note, 200);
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

  const validation = await validateJson(request, updateNoteSchema);
  if (!validation.success) return validation.response;

  try {
    const { id } = await params;
    const note = await NotesService.updateNote(auth.user.id, id, validation.data);
    return successResponse(note, 200);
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
    await NotesService.deleteNote(auth.user.id, id);
    return successResponse({ deleted: true }, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
