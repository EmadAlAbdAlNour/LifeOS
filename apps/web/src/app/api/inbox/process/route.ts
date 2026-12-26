// Life OS — Inbox processing actions (the only way items leave the inbox)
import { processInboxSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { ConnectedService } from '../../../../lib/services/connected.service';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  const validation = await validateJson(request, processInboxSchema);
  if (!validation.success) return validation.response;
  try {
    return successResponse(await ConnectedService.processInbox(auth.user.id, validation.data), 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
