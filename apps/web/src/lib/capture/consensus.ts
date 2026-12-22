export type CaptureLearningVote = { actionKind: string };

/**
 * Require two independent accounts to agree on exactly one action kind.
 * If two different kinds each reach quorum, suspend the pattern for review.
 */
export function resolveCaptureLearningConsensus(votes: CaptureLearningVote[], quorum = 2) {
  const counts = new Map<string, number>();
  for (const vote of votes) counts.set(vote.actionKind, (counts.get(vote.actionKind) ?? 0) + 1);
  const consensus = [...counts.entries()].filter(([, count]) => count >= quorum);
  return {
    confirmations: votes.length,
    status: consensus.length > 1 ? 'REVIEW' : consensus.length === 1 ? 'ACTIVE' : 'PENDING',
    actionKinds: consensus.length === 1 ? [consensus[0][0]] : [...counts.keys()].sort(),
  } as const;
}
