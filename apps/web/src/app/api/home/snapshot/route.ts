// Life OS — Home Daily Planning Snapshot Route Handler
// Standards: FR-HOME-001 through FR-HOME-005, NFR-SEC-003

import { errorResponse, successResponse } from '../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { HomeService } from '../../../../lib/services/home.service';
import { resolveRequestTimeZone } from '../../../../lib/timezone';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const dateParam = url.searchParams.get('date');
  const isDateOnly = dateParam !== null && /^\d{4}-\d{2}-\d{2}$/.test(dateParam);
  const targetDate = !dateParam
    ? new Date()
    : isDateOnly
      ? new Date(`${dateParam}T00:00:00.000Z`)
      : new Date(dateParam);
  if (dateParam && Number.isNaN(targetDate.getTime())) {
    return errorResponse({ code: 'VALIDATION_ERROR', message: 'Invalid date. Expected YYYY-MM-DD or an ISO datetime.', status: 400 });
  }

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
