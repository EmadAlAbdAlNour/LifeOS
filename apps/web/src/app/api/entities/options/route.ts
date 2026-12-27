// Life OS — EntityPicker options: searchable, paginated, ownership-scoped
import { entityOptionsQuerySchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateQuery } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { ConnectedService } from '../../../../lib/services/connected.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  const parsed = validateQuery(request, entityOptionsQuerySchema);
  if (!parsed.success) return parsed.response;
  try {
    const { type, q, page, limit } = parsed.data;
    return successResponse(await ConnectedService.entityOptions(auth.user.id, type, q, page, limit), 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
