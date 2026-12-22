-- Shared Smart Capture learning memory.
-- Deliberately stores keyed fingerprints and abstract action kinds only.
-- Raw prompts, titles, descriptions, amounts, dates, and account identifiers are not stored.
CREATE TABLE "capture_learning_patterns" (
  "id" TEXT NOT NULL,
  "key_hash" TEXT NOT NULL,
  "locale" TEXT NOT NULL,
  "action_kinds" JSONB NOT NULL,
  "confirmations" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "capture_learning_patterns_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "capture_learning_patterns_key_hash_key" ON "capture_learning_patterns"("key_hash");
CREATE INDEX "capture_learning_patterns_status_locale_confirmations_idx" ON "capture_learning_patterns"("status", "locale", "confirmations");

CREATE TABLE "capture_learning_votes" (
  "id" TEXT NOT NULL,
  "pattern_id" TEXT NOT NULL,
  "contributor_hash" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "capture_learning_votes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "capture_learning_votes_pattern_id_contributor_hash_key" ON "capture_learning_votes"("pattern_id", "contributor_hash");
CREATE INDEX "capture_learning_votes_created_at_idx" ON "capture_learning_votes"("created_at");
ALTER TABLE "capture_learning_votes"
  ADD CONSTRAINT "capture_learning_votes_pattern_id_fkey"
  FOREIGN KEY ("pattern_id") REFERENCES "capture_learning_patterns"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
