// Life OS — Life Area item (archive by default; ?hard=true deletes, records unlinked)
import { updateLifeAreaSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { ConnectedService } from '../../../../lib/services/connected.service';

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  try {
    const { id } = await params;
    return successResponse(await ConnectedService.getArea(auth.user.id, id), 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  const validation = await validateJson(request, updateLifeAreaSchema);
  if (!validation.success) return validation.response;
  try {
    const { id } = await params;
    const area = await ConnectedService.updateArea(auth.user.id, id, validation.data);
    return successResponse(area, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  try {
    const { id } = await params;
    const hard = new URL(request.url).searchParams.get('hard') === 'true';
    const result = await ConnectedService.deleteArea(auth.user.id, id, hard);
    return successResponse(result, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
