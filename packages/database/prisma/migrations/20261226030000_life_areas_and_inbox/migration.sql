-- Connected LifeOS: life areas and inbox. Additive only; existing rows remain valid unlinked.
-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "area_id" TEXT,
ADD COLUMN     "inbox_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "area_id" TEXT;

-- AlterTable
ALTER TABLE "goals" ADD COLUMN     "area_id" TEXT;

-- AlterTable
ALTER TABLE "notes" ADD COLUMN     "area_id" TEXT,
ADD COLUMN     "inbox_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "life_areas" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color_tag" TEXT,
    "icon_tag" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "life_areas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "life_areas_user_id_archived_at_sort_order_idx" ON "life_areas"("user_id", "archived_at", "sort_order");

-- CreateIndex
CREATE INDEX "tasks_area_id_idx" ON "tasks"("area_id");

-- CreateIndex
CREATE INDEX "tasks_user_id_inbox_at_idx" ON "tasks"("user_id", "inbox_at");

-- CreateIndex
CREATE INDEX "projects_area_id_idx" ON "projects"("area_id");

-- CreateIndex
CREATE INDEX "goals_area_id_idx" ON "goals"("area_id");

-- CreateIndex
CREATE INDEX "habit_definitions_area_id_idx" ON "habit_definitions"("area_id");

-- CreateIndex
CREATE INDEX "notes_area_id_idx" ON "notes"("area_id");

-- CreateIndex
CREATE INDEX "notes_user_id_inbox_at_idx" ON "notes"("user_id", "inbox_at");

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "life_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "life_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goals" ADD CONSTRAINT "goals_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "life_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habit_definitions" ADD CONSTRAINT "habit_definitions_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "life_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notes" ADD CONSTRAINT "notes_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "life_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_areas" ADD CONSTRAINT "life_areas_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
