// Life OS — Life Area overview aggregation
import { successResponse } from '../../../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../../../lib/auth/session';
import { getLocalDateString } from '../../../../../lib/timezone';
import { handleServiceError } from '../../../../../lib/services/base.service';
import { ConnectedService } from '../../../../../lib/services/connected.service';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  try {
    const { id } = await params;
    const zone = new URL(request.url).searchParams.get('timezone');
    const overview = await ConnectedService.areaOverview(auth.user.id, id, getLocalDateString(zone));
    return successResponse(overview, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
