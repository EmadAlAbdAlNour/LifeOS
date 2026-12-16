// Life OS — Single Note Markdown Export Route Handler
// Standards: FR-NOTE-006, NFR-SEC-003

import { requireAuthenticatedUser } from '../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../lib/services/base.service';
import { NotesService } from '../../../../../lib/services/notes.service';
import { contentDispositionAttachment } from '../../../../../lib/export/filename';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id } = await params;
    const { filename, content } = await NotesService.exportSingleNoteMarkdown(auth.user.id, id);
    return new Response(content, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': contentDispositionAttachment(filename),
      },
    });
  } catch (error) {
    return handleServiceError(error);
  }
}
