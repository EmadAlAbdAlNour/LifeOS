-- Generalized templates store only keyed hashes of allow-listed intent features.
CREATE TABLE "capture_learning_templates" (
  "id" TEXT NOT NULL, "feature_hash" TEXT NOT NULL, "locale" TEXT NOT NULL,
  "action_kinds" JSONB NOT NULL, "confirmations" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "capture_learning_templates_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "capture_learning_templates_feature_hash_key" ON "capture_learning_templates"("feature_hash");
CREATE INDEX "capture_learning_templates_status_locale_confirmations_idx" ON "capture_learning_templates"("status", "locale", "confirmations");
CREATE TABLE "capture_learning_template_votes" (
  "id" TEXT NOT NULL, "template_id" TEXT NOT NULL, "contributor_hash" TEXT NOT NULL,
  "action_kind" TEXT NOT NULL, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "capture_learning_template_votes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "capture_learning_template_votes_template_id_contributor_hash_key" ON "capture_learning_template_votes"("template_id", "contributor_hash");
CREATE INDEX "capture_learning_template_votes_created_at_idx" ON "capture_learning_template_votes"("created_at");
ALTER TABLE "capture_learning_template_votes" ADD CONSTRAINT "capture_learning_template_votes_template_id_fkey"
FOREIGN KEY ("template_id") REFERENCES "capture_learning_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
