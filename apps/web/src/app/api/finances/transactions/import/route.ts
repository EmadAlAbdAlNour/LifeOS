// Life OS — CSV Import Route Handler
// Standards: FR-FIN-010, NFR-SEC-003

import { type SupportedCurrency } from '@lifeos/contracts';
import { errorResponse, successResponse } from '../../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../lib/services/base.service';
import { FinancesService } from '../../../../../lib/services/finances.service';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const contentType = request.headers.get('content-type') || '';
    let csvContent = '';
    let defaultCurrency: SupportedCurrency = 'USD';

    if (contentType.includes('application/json')) {
      const body = await request.json();
      if (!body.csv || typeof body.csv !== 'string') {
        return errorResponse({
          code: 'VALIDATION_ERROR',
          message: 'Missing or invalid csv string in request payload',
          status: 400,
        });
      }
      csvContent = body.csv;
      if (body.currency) defaultCurrency = body.currency;
    } else {
      csvContent = await request.text();
    }

    const result = await FinancesService.importTransactionsCsv(
      auth.user.id,
      csvContent,
      defaultCurrency
    );

    return successResponse(result, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
