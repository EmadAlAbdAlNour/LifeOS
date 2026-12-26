// Life OS — Global Search v2: all entity types, grouped, deterministic
// ranking with Arabic-aware normalization. Results deep-link to detail pages.
import { searchQueryParamsSchema } from '@lifeos/validation';
import { successResponse } from '../../../lib/api/response';
import { validateQuery } from '../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../lib/auth/session';
import { handleServiceError } from '../../../lib/services/base.service';
import { ConnectedService } from '../../../lib/services/connected.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  const parsed = validateQuery(request, searchQueryParamsSchema);
  if (!parsed.success) return parsed.response;
  try {
    const result = await ConnectedService.search(auth.user.id, parsed.data.q ?? '', parsed.data.perType ?? 6);
    return successResponse(result, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
