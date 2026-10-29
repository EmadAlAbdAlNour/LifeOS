// Life OS — Irreversible Account Erasure Route Handler
// Standards: FR-DATA-003, NFR-SEC-003, NFR-SEC-004

import { accountWipeSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { DataService } from '../../../../lib/services/data.service';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, accountWipeSchema);
  if (!validation.success) return validation.response;

  try {
    const result = await DataService.wipeUserData(auth.user.id);
    return successResponse(result, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
