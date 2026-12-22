-- Record each account's independently confirmed classification.
-- Conflicting consensus moves a pattern to REVIEW instead of teaching an ambiguous rule.
ALTER TABLE "capture_learning_votes"
  ADD COLUMN "action_kind" TEXT NOT NULL DEFAULT '';
