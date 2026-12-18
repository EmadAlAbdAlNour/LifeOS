// Life OS — Home Daily Planning Snapshot Route Handler
// Standards: FR-HOME-001 through FR-HOME-005, NFR-SEC-003

import { successResponse } from '../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { HomeService } from '../../../../lib/services/home.service';
import { resolveRequestTimeZone } from '../../../../lib/timezone';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const dateParam = url.searchParams.get('date');
  const targetDate = dateParam ? new Date(dateParam) : new Date();

  try {
    const snapshot = await HomeService.getDailySnapshot(
      auth.user.id,
      targetDate,
      resolveRequestTimeZone(request)
    );
    return successResponse(snapshot, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
