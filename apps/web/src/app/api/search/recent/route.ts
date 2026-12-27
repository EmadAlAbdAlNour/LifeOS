// Life OS — Recently updated records across types (search empty state)
import { successResponse } from '../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { ConnectedService } from '../../../../lib/services/connected.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  try {
    const limit = Number(new URL(request.url).searchParams.get('limit')) || 10;
    return successResponse(await ConnectedService.recent(auth.user.id, limit), 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
