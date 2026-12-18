// Life OS — Single Habit Route Handlers
// Standards: FR-HABIT-001, FR-HABIT-004, FR-HABIT-005, FR-HABIT-015, NFR-SEC-003

import { updateHabitDefinitionSchema } from '@lifeos/validation';
import { successResponse } from '../../../../lib/api/response';
import { validateJson } from '../../../../lib/api/validate';
import { requireAuthenticatedUser } from '../../../../lib/auth/session';
import { handleServiceError } from '../../../../lib/services/base.service';
import { HabitsService } from '../../../../lib/services/habits.service';
import { resolveRequestTimeZone } from '../../../../lib/timezone';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id } = await params;
    const habit = await HabitsService.getHabit(auth.user.id, id, resolveRequestTimeZone(request));
    return successResponse(habit, 200, {
      disclaimers: HabitsService.MEDICAL_DISCLAIMER,
    });
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, updateHabitDefinitionSchema);
  if (!validation.success) return validation.response;

  try {
    const { id } = await params;
    const habit = await HabitsService.updateHabit(
      auth.user.id,
      id,
      validation.data,
      resolveRequestTimeZone(request)
    );
    return successResponse(habit, 200, {
      disclaimers: HabitsService.MEDICAL_DISCLAIMER,
    });
  } catch (error) {
    return handleServiceError(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  try {
    const { id } = await params;
    await HabitsService.deleteHabit(auth.user.id, id);
    return successResponse({ deleted: true }, 200);
  } catch (error) {
    return handleServiceError(error);
  }
}
