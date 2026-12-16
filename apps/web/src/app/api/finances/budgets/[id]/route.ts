// Life OS — Budget Delete Route Handler
// Standards: FR-FIN-005, NFR-SEC-003

import { successResponse } from '../../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../lib/services/base.service';
import { FinancesService } from '../../../../../lib/services/finances.service';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const { id } = await params;

  try {
    await FinancesService.deleteBudget(auth.user.id, id);
    return successResponse({ deleted: true }, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
