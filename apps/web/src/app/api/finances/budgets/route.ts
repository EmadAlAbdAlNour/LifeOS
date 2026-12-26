// Life OS — Budgets API Route Handlers
// Standards: FR-FIN-005, FR-FIN-006, FR-FIN-011, NFR-SEC-003

import { type SupportedCurrency } from '@lifeos/contracts';
import { setBudgetSchema, supportedCurrencySchema, yearMonthSchema } from '@lifeos/validation';
import { errorResponse, successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { FinancesService } from '../../../../lib/services/finances.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const month = url.searchParams.get('month') || new Date().toISOString().slice(0, 7);
  const currency = url.searchParams.get('currency') as SupportedCurrency | null;

  if (currency && !supportedCurrencySchema.safeParse(currency).success) {
    return errorResponse({ code: 'VALIDATION_ERROR', message: 'Invalid currency code. Supported currencies: USD, EGP, SYP.', status: 400 });
  }
  const monthValidation = yearMonthSchema.safeParse(month);
  if (!monthValidation.success) {
    return errorResponse({
      code: 'VALIDATION_ERROR',
      message: 'Invalid month format. Expected YYYY-MM.',
      status: 400,
    });
  }

  try {
    const budgets = await FinancesService.listBudgets(auth.user.id, month, currency ?? undefined);
    return successResponse(budgets, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, setBudgetSchema);
  if (!validation.success) return validation.response;

  try {
    const budget = await FinancesService.setBudget(auth.user.id, validation.data);
    return successResponse(budget, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
