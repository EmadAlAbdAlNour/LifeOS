// Life OS — Related Items for a project (connected system, Phase 2)
import { successResponse } from '../../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../lib/services/base.service';
import { ConnectedService } from '../../../../../lib/services/connected.service';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  try {
    const { id } = await params;
    const limit = Number(new URL(request.url).searchParams.get('limit')) || 10;
    const related = await ConnectedService.related(auth.user.id, 'project', id, limit);
    return successResponse(related, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
