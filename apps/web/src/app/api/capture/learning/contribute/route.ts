import { captureLearningContributionSchema } from '@lifeos/validation';
import { db } from '@lifeos/database';
import { successResponse, errorResponse } from '@/lib/api/response';
import { validateJson } from '@/lib/api/validate';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { checkRateLimit } from '@/lib/auth/rate-limit';
import { hashCaptureContributor, hashCapturePattern } from '@/lib/capture/learning';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;
  const validation = await validateJson(request, captureLearningContributionSchema);
  if (!validation.success) return validation.response;

  try {
    const limit = await checkRateLimit('capture_learning_contribute_user', auth.user.id, { maxAttempts: 30, windowSeconds: 86400 });
    if (!limit.allowed) return errorResponse({ message: 'Capture learning contribution limit reached.', status: 429 });

    const keyHash = hashCapturePattern(validation.data.text, validation.data.locale);
    const contributorHash = hashCaptureContributor(auth.user.id);
    const actionKinds = [validation.data.actionKind];

    const outcome = await db.$transaction(async tx => {
      const pattern = await tx.captureLearningPattern.upsert({
        where: { keyHash },
        create: { keyHash, locale: validation.data.locale, actionKinds, confirmations: 0, status: 'PENDING' },
        update: {},
      });

      const existingKinds = Array.isArray(pattern.actionKinds) ? pattern.actionKinds : [];
      if (existingKinds.length !== 1 || existingKinds[0] !== validation.data.actionKind) {
        return { accepted: false, active: pattern.status === 'ACTIVE' };
      }

      try {
        await tx.captureLearningVote.create({ data: { patternId: pattern.id, contributorHash } });
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
          return { accepted: false, active: pattern.status === 'ACTIVE' };
        }
        throw error;
      }

      const confirmations = await tx.captureLearningVote.count({ where: { patternId: pattern.id } });
      const updated = await tx.captureLearningPattern.update({
        where: { id: pattern.id },
        data: {
          confirmations,
          status: confirmations >= 2 ? 'ACTIVE' : 'PENDING',
        },
      });
      return { accepted: true, active: updated.status === 'ACTIVE' };
    });

    return successResponse(outcome);
  } catch {
    // Contribution failure must not undo a user's already-saved capture.
    return successResponse({ accepted: false, active: false });
  }
}
