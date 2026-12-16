// Life OS — Account Data Export Route Handler
// Standards: FR-DATA-001, NFR-SEC-001, NFR-SEC-002, NFR-SEC-003

import { successResponse } from '../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { DataService } from '../../../../lib/services/data.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const data = await DataService.exportUserData(auth.user.id);
    return successResponse(data, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
