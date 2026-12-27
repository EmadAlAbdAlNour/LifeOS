-- Connected LifeOS: connected indexes. Additive only; existing rows remain valid unlinked.
-- CreateIndex
CREATE INDEX "tasks_project_id_idx" ON "tasks"("project_id");

-- CreateIndex
CREATE INDEX "tasks_goal_id_idx" ON "tasks"("goal_id");

-- CreateIndex
CREATE INDEX "projects_goal_id_idx" ON "projects"("goal_id");

-- CreateIndex
CREATE INDEX "habit_definitions_replacement_habit_id_idx" ON "habit_definitions"("replacement_habit_id");

-- CreateIndex
CREATE INDEX "finance_categories_parent_category_id_idx" ON "finance_categories"("parent_category_id");
