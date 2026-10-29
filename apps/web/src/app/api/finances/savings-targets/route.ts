// Life OS — Savings Targets Collection Route Handlers
// Standards: FR-FIN-007, FR-FIN-011, NFR-SEC-003

import { type SupportedCurrency } from '@lifeos/contracts';
import { createSavingsTargetSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { FinancesService } from '../../../../lib/services/finances.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const currency = url.searchParams.get('currency') as SupportedCurrency | null;

  try {
    const targets = await FinancesService.listSavingsTargets(auth.user.id, currency ?? undefined);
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
