// Life OS — Day Receipt Route Handler
// Standards: FR-HOME-001..006, NFR-SEC-003

import { dayReceiptQuerySchema } from '@lifeos/validation';
import { errorResponse, successResponse } from '../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { ReceiptService } from '../../../../lib/services/receipt.service';
import { resolveRequestTimeZone } from '../../../../lib/timezone';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const parsed = dayReceiptQuerySchema.safeParse(Object.fromEntries(url.searchParams.entries()));
  if (!parsed.success) {
    return errorResponse({
      code: 'VALIDATION_ERROR',
      message: 'date must be a YYYY-MM-DD date',
      status: 400,
    });
  }

  try {
    const receipt = await ReceiptService.getDayReceipt(
      auth.user.id,
      { date: parsed.data.date ?? null },
      resolveRequestTimeZone(request)
    );
    return successResponse(receipt, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
