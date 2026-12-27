-- Connected LifeOS: organize and home blocks. Additive only; existing rows remain valid unlinked.
-- AlterTable
ALTER TABLE "user_preferences" ADD COLUMN     "home_blocks" JSONB;

-- CreateTable
CREATE TABLE "organize_dismissals" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "rule_id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "dismissed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organize_dismissals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "organize_dismissals_user_id_rule_id_idx" ON "organize_dismissals"("user_id", "rule_id");

-- CreateIndex
CREATE UNIQUE INDEX "organize_dismissals_user_id_rule_id_entity_type_entity_id_key" ON "organize_dismissals"("user_id", "rule_id", "entity_type", "entity_id");

-- AddForeignKey
ALTER TABLE "organize_dismissals" ADD CONSTRAINT "organize_dismissals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
