// Life OS — CSV Export Route Handler
// Standards: FR-FIN-010, NFR-SEC-003

import { transactionQueryFilterSchema } from '@lifeos/validation';
import { requireAuthenticatedUser } from '../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../lib/services/base.service';
import { FinancesService } from '../../../../../lib/services/finances.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const queryParams = Object.fromEntries(url.searchParams.entries());
  const parsedFilter = transactionQueryFilterSchema.safeParse(queryParams);

  try {
    const csvData = await FinancesService.exportTransactionsCsv(
      auth.user.id,
      parsedFilter.success ? parsedFilter.data : undefined
    );

    return new Response(csvData, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="transactions-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    return handleServiceError(error);
  }
}
