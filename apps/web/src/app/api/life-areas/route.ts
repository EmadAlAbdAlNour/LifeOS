// Life OS — Life Areas collection (Phase 3)
import { createLifeAreaSchema } from '@lifeos/validation';
import { successResponse } from '../../../lib/api/response';
import { validateJson } from '../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../lib/auth/session';
import { handleServiceError } from '../../../lib/services/base.service';
import { ConnectedService } from '../../../lib/services/connected.service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  try {
    const includeArchived = new URL(request.url).searchParams.get('includeArchived') === 'true';
    const areas = await ConnectedService.listAreas(auth.user.id, includeArchived);
    return successResponse(areas, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  const validation = await validateJson(request, createLifeAreaSchema);
  if (!validation.success) return validation.response;
  try {
    const area = await ConnectedService.createArea(auth.user.id, validation.data);
    return successResponse(area, 201);
  } catch (error) {
    return handleServiceError(error);
  }
}
