import { API_ERROR_CODES } from '@lifeos/contracts';
import { captureInterpretRequestSchema } from '@lifeos/validation';
import { errorResponse, successResponse } from '@/lib/api/response';
import { validateJson } from '@/lib/api/validate';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { checkRateLimit } from '@/lib/auth/rate-limit';
import { interpretCapture } from '@/lib/capture/interpreter';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const validation = await validateJson(request, captureInterpretRequestSchema);
  if (!validation.success) return validation.response;

  const limit = await checkRateLimit('capture_ai_user', auth.user.id, {
    maxAttempts: 20,
    windowSeconds: 3600,
  });
  if (!limit.allowed) {
    return errorResponse({
      code: API_ERROR_CODES.RATE_LIMITED,
      message: 'AI capture limit reached. Try again later.',
      status: 429,
    });
  }

  const validation = await validateJson(request, captureInterpretRequestSchema);
  if (!validation.success) return validation.response;

  try {
    return successResponse(await interpretCapture(validation.data));
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    if (code === 'AI_GATEWAY_AUTH_MISSING') return errorResponse({ message: 'AI capture is not configured yet.', status: 503 });
    if (code === 'AI_GATEWAY_CREDITS_EXHAUSTED') return errorResponse({ message: 'AI capture credits are unavailable. Use local capture or try later.', status: 503 });
    if (code === 'AI_GATEWAY_RATE_LIMITED') return errorResponse({ code: API_ERROR_CODES.RATE_LIMITED, message: 'AI provider is busy. Try again shortly.', status: 429 });
    if (code === 'AI_GATEWAY_AUTH_FAILED') return errorResponse({ message: 'AI capture authentication failed. Check server configuration.', status: 503 });
    if (code === 'AI_GATEWAY_INVALID_RESPONSE') return errorResponse({ message: 'AI could not produce a valid interpretation. Please edit the text and try again.', status: 422 });
    if (error instanceof Error && error.name === 'TimeoutError') return errorResponse({ message: 'AI capture timed out. Please try again.', status: 504 });
    return errorResponse({ message: 'AI capture is temporarily unavailable.', status: 503 });
  }
}
