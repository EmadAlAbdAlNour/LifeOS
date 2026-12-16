-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "dropped_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "estimated_minutes" INTEGER;

-- CreateTable
CREATE TABLE "task_due_date_changes" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "task_id" TEXT NOT NULL,
    "from_due_date" DATE,
    "to_due_date" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_due_date_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "day_receipts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "closed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "day_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "task_due_date_changes_user_id_created_at_idx" ON "task_due_date_changes"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "task_due_date_changes_task_id_created_at_idx" ON "task_due_date_changes"("task_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "day_receipts_user_id_date_key" ON "day_receipts"("user_id", "date");

-- AddForeignKey
ALTER TABLE "task_due_date_changes" ADD CONSTRAINT "task_due_date_changes_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "day_receipts" ADD CONSTRAINT "day_receipts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
