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

    const outcome = await db.$transaction(async tx => {
      const pattern = await tx.captureLearningPattern.upsert({
        where: { keyHash },
        create: { keyHash, locale: validation.data.locale, actionKinds: [], confirmations: 0, status: 'PENDING' },
        update: {},
      });

      try {
        await tx.captureLearningVote.create({
          data: { patternId: pattern.id, contributorHash, actionKind: validation.data.actionKind },
        });
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
          return { accepted: false, active: pattern.status === 'ACTIVE', status: pattern.status };
        }
        throw error;
      }

      const votes = await tx.captureLearningVote.findMany({
        where: { patternId: pattern.id },
        select: { actionKind: true },
      });
      const counts = new Map<string, number>();
      for (const vote of votes) counts.set(vote.actionKind, (counts.get(vote.actionKind) ?? 0) + 1);
      const consensus = [...counts.entries()].filter(([, count]) => count >= 2);
      const status = consensus.length > 1 ? 'REVIEW' : consensus.length === 1 ? 'ACTIVE' : 'PENDING';
      const actionKinds = consensus.length === 1
        ? [consensus[0][0]]
        : [...counts.keys()].sort();

      const updated = await tx.captureLearningPattern.update({
        where: { id: pattern.id },
        data: { confirmations: votes.length, actionKinds, status },
      });
      return { accepted: true, active: updated.status === 'ACTIVE', status: updated.status };
    });

    return successResponse(outcome);
  } catch {
    // Contribution failure must not undo a user's already-saved capture.
    return successResponse({ accepted: false, active: false, status: 'UNAVAILABLE' });
  }
}
