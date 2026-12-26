// Life OS — Calendar aggregation (read-only; range bounded to 92 days)
import { calendarQuerySchema } from '@lifeos/validation';
import { successResponse } from '../../../lib/api/response';
import { validateQuery } from '../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../lib/auth/session';
import { handleServiceError } from '../../../lib/services/base.service';
import { ConnectedService } from '../../../lib/services/connected.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  const parsed = validateQuery(request, calendarQuerySchema);
  if (!parsed.success) return parsed.response;
  try {
    return successResponse(await ConnectedService.calendar(auth.user.id, parsed.data.from, parsed.data.to), 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
