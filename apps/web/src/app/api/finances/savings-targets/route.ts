// Life OS — Savings Targets Collection Route Handlers
// Standards: FR-FIN-007, FR-FIN-011, NFR-SEC-003

import { type SupportedCurrency } from '@lifeos/contracts';
import { createSavingsTargetSchema, supportedCurrencySchema, uuidSchema } from '@lifeos/validation';
import { errorResponse, successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { FinancesService } from '../../../../lib/services/finances.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const currency = url.searchParams.get('currency') as SupportedCurrency | null;
  const goalId = url.searchParams.get('goalId');
  if (currency && !supportedCurrencySchema.safeParse(currency).success) {
    return errorResponse({ code: 'VALIDATION_ERROR', message: 'Invalid currency code. Supported currencies: USD, EGP, SYP.', status: 400 });
  }
  if (goalId && !uuidSchema.safeParse(goalId).success) {
    return errorResponse({ code: 'VALIDATION_ERROR', message: 'Invalid goalId.', status: 400 });
  }

  try {
    const targets = await FinancesService.listSavingsTargets(auth.user.id, currency ?? undefined, goalId ?? undefined);
    return successResponse(targets, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, createSavingsTargetSchema);
  if (!validation.success) return validation.response;

  try {
    const target = await FinancesService.createSavingsTarget(auth.user.id, validation.data);
    return successResponse(target, 201);
  } catch (error) {
    return handleServiceError(error);
  }
}
