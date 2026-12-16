// Life OS — Transactions Collection Route Handlers
// Standards: FR-FIN-001, FR-FIN-002, FR-FIN-003, FR-FIN-011, NFR-SEC-003

import { createTransactionSchema, transactionQueryFilterSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { FinancesService } from '../../../../lib/services/finances.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const queryParams = Object.fromEntries(url.searchParams.entries());
  const parsedFilter = transactionQueryFilterSchema.safeParse(queryParams);

  try {
    const result = await FinancesService.listTransactions(
      auth.user.id,
      parsedFilter.success ? parsedFilter.data : undefined
    );
    return successResponse(result.items, 200, {
      page: result.page,
      limit: result.limit,
      total: result.total,
      hasMore: result.hasMore,
    });
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, createTransactionSchema);
  if (!validation.success) return validation.response;

  try {
    const tx = await FinancesService.createTransaction(auth.user.id, validation.data);
    return successResponse(tx, 201);
  } catch (error) {
    return handleServiceError(error);
  }
}
