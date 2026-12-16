// Life OS — Categories API Route Handlers
// Standards: FR-FIN-004, NFR-SEC-003, NFR-VAL-001

import { createCategorySchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { FinancesService } from '../../../../lib/services/finances.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const categories = await FinancesService.listCategories(auth.user.id);
    return successResponse(categories, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, createCategorySchema);
  if (!validation.success) return validation.response;

  try {
    const category = await FinancesService.createCategory(auth.user.id, validation.data);
    return successResponse(category, 201);
  } catch (error) {
    return handleServiceError(error);
  }
}
