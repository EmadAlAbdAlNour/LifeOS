// Life OS — Weekly Review Route Handler
// Standards: FR-HOME-006, NFR-SEC-003

import { weeklyReviewQuerySchema } from '@lifeos/validation';
import { errorResponse } from '../../../../lib/api/response';
import { successResponse } from '../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { WeeklyReviewService } from '../../../../lib/services/review.service';
import { resolveRequestTimeZone } from '../../../../lib/timezone';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const parsed = weeklyReviewQuerySchema.safeParse(Object.fromEntries(url.searchParams.entries()));
  if (!parsed.success) {
    return errorResponse({
      code: 'VALIDATION_ERROR',
      message: 'weekStart must be a YYYY-MM-DD date',
      status: 400,
    });
  }

  try {
    const review = await WeeklyReviewService.getWeeklyReview(
      auth.user.id,
      { weekStart: parsed.data.weekStart ?? null },
      resolveRequestTimeZone(request)
    );
    return successResponse(review, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
