// Life OS — Savings Target by ID Route Handlers
// Standards: FR-FIN-007, NFR-SEC-003

import { updateSavingsTargetSchema } from '@lifeos/validation';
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
    const target = await FinancesService.getSavingsTarget(auth.user.id, id);
    return successResponse(target, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const { id } = await params;
  const validation = await validateJson(request, updateSavingsTargetSchema);
  if (!validation.success) return validation.response;

  try {
    const updated = await FinancesService.updateSavingsTarget(auth.user.id, id, validation.data);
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
    await FinancesService.deleteSavingsTarget(auth.user.id, id);
    return successResponse({ deleted: true }, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
