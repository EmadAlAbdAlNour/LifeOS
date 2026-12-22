import { captureLearningLookupSchema } from '@lifeos/validation';
import { db } from '@lifeos/database';
import { successResponse, errorResponse } from '@/lib/api/response';
import { validateJson } from '@/lib/api/validate';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { checkRateLimit } from '@/lib/auth/rate-limit';
import { hashCapturePattern } from '@/lib/capture/learning';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  const validation = await validateJson(request, captureLearningLookupSchema);
  if (!validation.success) return validation.response;

  try {
    const limit = await checkRateLimit('capture_learning_lookup_user', auth.user.id, { maxAttempts: 1200, windowSeconds: 3600 });
    if (!limit.allowed) return errorResponse({ message: 'Capture learning lookup limit reached.', status: 429 });

    const keyHash = hashCapturePattern(validation.data.text, validation.data.locale);
    const pattern = await db.captureLearningPattern.findUnique({ where: { keyHash } });
    const kinds = Array.isArray(pattern?.actionKinds) ? pattern.actionKinds : [];
    const actionKind = pattern?.status === 'ACTIVE' && pattern.confirmations >= 2 && kinds.length === 1
      ? kinds[0]
      : null;
    return successResponse({ actionKind: typeof actionKind === 'string' ? actionKind : null });
  } catch {
    // Shared learning is an optimization. A missing secret or database issue
    // must never prevent normal local parsing or AI fallback.
    return successResponse({ actionKind: null });
  }
}
