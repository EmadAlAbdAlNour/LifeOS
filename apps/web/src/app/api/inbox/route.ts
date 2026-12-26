// Life OS — Universal Inbox (explicit membership only)
import { successResponse } from '../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../lib/auth/session';
import { handleServiceError } from '../../../lib/services/base.service';
import { ConnectedService } from '../../../lib/services/connected.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  try {
    return successResponse(await ConnectedService.inbox(auth.user.id), 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
