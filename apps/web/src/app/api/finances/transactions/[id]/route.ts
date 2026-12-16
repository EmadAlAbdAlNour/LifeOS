// Life OS — Transaction by ID Route Handlers
// Standards: FR-FIN-001, FR-FIN-002, NFR-SEC-003

import { updateTransactionSchema } from '@lifeos/validation';
import { successResponse } from '../../../../../lib/api/response';
import { validateJson } from '../../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../../lib/auth/session';
import { handleServiceError } from '../../../../../lib/services/base.service';
import { FinancesService } from '../../../../../lib/services/finances.service';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const { id } = await params;

  try {
    const tx = await FinancesService.getTransaction(auth.user.id, id);
    return successResponse(tx, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const { id } = await params;
  const validation = await validateJson(request, updateTransactionSchema);
  if (!validation.success) return validation.response;

  try {
    const updated = await FinancesService.updateTransaction(auth.user.id, id, validation.data);
    return successResponse(updated, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const { id } = await params;

  try {
    await FinancesService.deleteTransaction(auth.user.id, id);
    return successResponse({ deleted: true }, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
