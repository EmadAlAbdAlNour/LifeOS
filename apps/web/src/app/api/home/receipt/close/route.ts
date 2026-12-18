// Life OS — Stamp the Day as Finished ("أنهيت اليوم")
// Standards: FR-HOME-006, NFR-SEC-003
//
// No shift state machine: POST stamps the day, DELETE lifts the stamp. Both are
// idempotent and both return the receipt in its resulting state.

import { closeDayReceiptSchema } from '@lifeos/validation';
import { successResponse } from '../../../../../lib/api/response';
import { validateJson } from '../../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../lib/services/base.service';
import { ReceiptService } from '../../../../../lib/services/receipt.service';
import { resolveRequestTimeZone } from '../../../../../lib/timezone';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  // The body is optional: stamping today needs no payload at all.
  const rawBody = await request.text();
  let body: { date?: string } = {};
  if (rawBody.trim().length > 0) {
    const validation = await validateJson(
      new Request(request.url, { method: 'POST', body: rawBody, headers: request.headers }),
      closeDayReceiptSchema
    );
    if (!validation.success) return validation.response;
    body = validation.data;
  }

  try {
    const receipt = await ReceiptService.closeDay(
      auth.user.id,
      { date: body.date ?? null },
      resolveRequestTimeZone(request)
    );
    return successResponse(receipt, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const parsed = closeDayReceiptSchema.safeParse(Object.fromEntries(url.searchParams.entries()));

  try {
    const receipt = await ReceiptService.reopenDay(
      auth.user.id,
      { date: parsed.success ? parsed.data.date ?? null : null },
      resolveRequestTimeZone(request)
    );
    return successResponse(receipt, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
