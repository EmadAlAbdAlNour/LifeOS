// Life OS — Deterministic organize suggestions (no AI, never auto-applied)
import { successResponse } from '../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { ConnectedService } from '../../../../lib/services/connected.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  try {
    return successResponse(await ConnectedService.organizeSuggestions(auth.user.id), 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
