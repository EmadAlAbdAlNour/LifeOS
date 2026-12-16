// Life OS — Monthly Cash Flow Route Handler
// Standards: FR-FIN-008, FR-FIN-011, NFR-SEC-003

import { type SupportedCurrency } from '@lifeos/contracts';
import { supportedCurrencySchema } from '@lifeos/validation';
import { errorResponse, successResponse } from '../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { FinancesService } from '../../../../lib/services/finances.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const month = url.searchParams.get('month') || new Date().toISOString().slice(0, 7);
  const currencyParam = url.searchParams.get('currency');

  if (!currencyParam) {
    return errorResponse({
      code: 'VALIDATION_ERROR',
      message: 'Currency query parameter is mandatory. Strict currency isolation prohibits aggregated multi-currency cash flows.',
      status: 400,
    });
  }

  const currencyValidation = supportedCurrencySchema.safeParse(currencyParam);
  if (!currencyValidation.success) {
    return errorResponse({
      code: 'VALIDATION_ERROR',
      message: 'Invalid currency code. Supported currencies: USD, EGP, SYP.',
      status: 400,
    });
  }

  try {
    const cashFlow = await FinancesService.getMonthlyCashFlow(
      auth.user.id,
      month,
      currencyValidation.data as SupportedCurrency
    );
    return successResponse(cashFlow, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
