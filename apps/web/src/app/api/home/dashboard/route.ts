// Life OS — Home Dashboard Route Handler
// Standards: FR-HOME-001..006, NFR-SEC-003

import { successResponse } from '../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { HomeDashboardService } from '../../../../lib/services/dashboard.service';
import { resolveRequestTimeZone } from '../../../../lib/timezone';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const dashboard = await HomeDashboardService.getDashboard(
      auth.user.id,
      resolveRequestTimeZone(request)
    );
    return successResponse(dashboard, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
