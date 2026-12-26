-- Connected LifeOS: connected relationship fks. Additive only; existing rows remain valid unlinked.
-- AlterTable
ALTER TABLE "habit_definitions" ADD COLUMN     "area_id" TEXT,
ADD COLUMN     "goal_id" TEXT;

-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "project_id" TEXT;

-- AlterTable
ALTER TABLE "savings_targets" ADD COLUMN     "goal_id" TEXT;

-- CreateIndex
CREATE INDEX "habit_definitions_goal_id_idx" ON "habit_definitions"("goal_id");

-- CreateIndex
CREATE INDEX "transactions_project_id_currency_idx" ON "transactions"("project_id", "currency");

-- CreateIndex
CREATE INDEX "savings_targets_goal_id_idx" ON "savings_targets"("goal_id");

-- AddForeignKey
ALTER TABLE "habit_definitions" ADD CONSTRAINT "habit_definitions_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "savings_targets" ADD CONSTRAINT "savings_targets_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
