-- Life OS — Initial Database Migration
-- Standards: NFR-SEC-001, NFR-SEC-002, NFR-SEC-005, FR-FIN-001..012, FR-TASK-001..008, FR-NOTE-001..006

-- 1. Users table
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- 2. User Preferences table
CREATE TABLE "user_preferences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "theme" TEXT NOT NULL DEFAULT 'SYSTEM',
    "default_currency" TEXT NOT NULL DEFAULT 'USD',
    "week_starts_on" INTEGER NOT NULL DEFAULT 1,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "user_preferences_user_id_key" ON "user_preferences"("user_id");

-- 3. Refresh Tokens table (supports rotation and family revocation)
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "replaced_by_token_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens"("family_id");

-- 4. Persistent Rate Limiting table (NFR-SEC-005)
CREATE TABLE "rate_limits" (
    "id" TEXT NOT NULL,
    "key_hash" TEXT NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 1,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rate_limits_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "rate_limits_key_hash_key" ON "rate_limits"("key_hash");
CREATE INDEX "rate_limits_expires_at_idx" ON "rate_limits"("expires_at");

-- 5. Tasks table
CREATE TABLE "tasks" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'P3_MEDIUM',
    "status" TEXT NOT NULL DEFAULT 'TODO',
    "due_date" DATE,
    "due_time" TEXT,
    "timezone" TEXT,
    "project_id" TEXT,
    "goal_id" TEXT,
    "parent_task_id" TEXT,
    "recurrence_rule" JSONB,
    "is_pinned_for_today" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "tasks_parent_task_id_due_date_key" ON "tasks"("parent_task_id", "due_date");
CREATE INDEX "tasks_user_id_status_idx" ON "tasks"("user_id", "status");
CREATE INDEX "tasks_user_id_due_date_idx" ON "tasks"("user_id", "due_date");

-- 6. Checklist Items table
CREATE TABLE "checklist_items" (
    "id" TEXT NOT NULL,
    "task_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "is_completed" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "checklist_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "checklist_items_task_id_order_idx" ON "checklist_items"("task_id", "order");

-- 7. Projects table
CREATE TABLE "projects" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "target_date" DATE,
    "color_tag" TEXT,
    "icon_tag" TEXT,
    "goal_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "projects_user_id_status_idx" ON "projects"("user_id", "status");

-- 8. Project Milestones table
CREATE TABLE "project_milestones" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "target_date" DATE,
    "is_completed" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_milestones_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "project_milestones_project_id_order_idx" ON "project_milestones"("project_id", "order");

-- 9. Goals table
CREATE TABLE "goals" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "target_date" DATE,
    "metric_type" TEXT NOT NULL DEFAULT 'NUMERIC',
    "initial_value" DECIMAL(14,2),
    "current_value" DECIMAL(14,2),
    "target_value" DECIMAL(14,2),
    "unit" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "goals_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "goals_user_id_status_idx" ON "goals"("user_id", "status");

-- 10. Goal Milestones table
CREATE TABLE "goal_milestones" (
    "id" TEXT NOT NULL,
    "goal_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "target_date" DATE,
    "target_value" DECIMAL(14,2),
    "is_completed" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "goal_milestones_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "goal_milestones_goal_id_order_idx" ON "goal_milestones"("goal_id", "order");

-- 11. Habit Definitions table
CREATE TABLE "habit_definitions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "desired_outcome" TEXT,
    "cues" TEXT,
    "consequences" TEXT,
    "replacement_habit_id" TEXT,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "is_paused" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "habit_definitions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "habit_definitions_user_id_is_archived_idx" ON "habit_definitions"("user_id", "is_archived");

-- 12. Habit Schedules table
CREATE TABLE "habit_schedules" (
    "id" TEXT NOT NULL,
    "habit_definition_id" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "target_days_of_week" INTEGER[],
    "target_count_per_period" INTEGER,
    "preferred_time_of_day" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "habit_schedules_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "habit_schedules_habit_definition_id_key" ON "habit_schedules"("habit_definition_id");

-- 13. Habit Records table
CREATE TABLE "habit_records" (
    "id" TEXT NOT NULL,
    "habit_definition_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "record_type" TEXT NOT NULL,
    "emotional_state" TEXT,
    "context_note" TEXT,
    "recovery_action" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "habit_records_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "habit_records_habit_definition_id_timestamp_idx" ON "habit_records"("habit_definition_id", "timestamp");
CREATE INDEX "habit_records_user_id_timestamp_idx" ON "habit_records"("user_id", "timestamp");

-- 14. Finance Categories table
CREATE TABLE "finance_categories" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "parent_category_id" TEXT,
    "icon" TEXT,
    "color" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "finance_categories_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "finance_categories_user_id_type_idx" ON "finance_categories"("user_id", "type");

-- 15. Transactions table
CREATE TABLE "transactions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "account_id" TEXT,
    "payment_method" TEXT,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "transactions_user_id_date_idx" ON "transactions"("user_id", "date");
CREATE INDEX "transactions_user_id_currency_idx" ON "transactions"("user_id", "currency");
CREATE INDEX "transactions_category_id_idx" ON "transactions"("category_id");

-- 16. Budgets table
CREATE TABLE "budgets" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "warning_threshold" INTEGER NOT NULL DEFAULT 80,
    "critical_threshold" INTEGER NOT NULL DEFAULT 100,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "budgets_user_id_category_id_month_currency_key" ON "budgets"("user_id", "category_id", "month", "currency");
CREATE INDEX "budgets_user_id_month_idx" ON "budgets"("user_id", "month");

-- 17. Savings Targets table
CREATE TABLE "savings_targets" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "target_amount" DECIMAL(14,2) NOT NULL,
    "current_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "target_date" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "savings_targets_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "savings_targets_user_id_currency_idx" ON "savings_targets"("user_id", "currency");

-- 18. Notes table
CREATE TABLE "notes" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "task_id" TEXT,
    "project_id" TEXT,
    "goal_id" TEXT,
    "habit_definition_id" TEXT,
    "detached_parent_title" TEXT,
    "detached_parent_type" TEXT,
    "detached_at" TIMESTAMP(3),
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "notes_user_id_is_pinned_idx" ON "notes"("user_id", "is_pinned");
CREATE INDEX "notes_user_id_is_archived_idx" ON "notes"("user_id", "is_archived");
CREATE INDEX "notes_task_id_idx" ON "notes"("task_id");
CREATE INDEX "notes_project_id_idx" ON "notes"("project_id");
CREATE INDEX "notes_goal_id_idx" ON "notes"("goal_id");
CREATE INDEX "notes_habit_definition_id_idx" ON "notes"("habit_definition_id");

-- Foreign Key Constraints
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "tasks" ADD CONSTRAINT "tasks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_parent_task_id_fkey" FOREIGN KEY ("parent_task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "projects" ADD CONSTRAINT "projects_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "projects" ADD CONSTRAINT "projects_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "project_milestones" ADD CONSTRAINT "project_milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "goals" ADD CONSTRAINT "goals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "goal_milestones" ADD CONSTRAINT "goal_milestones_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "habit_definitions" ADD CONSTRAINT "habit_definitions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "habit_definitions" ADD CONSTRAINT "habit_definitions_replacement_habit_id_fkey" FOREIGN KEY ("replacement_habit_id") REFERENCES "habit_definitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "habit_schedules" ADD CONSTRAINT "habit_schedules_habit_definition_id_fkey" FOREIGN KEY ("habit_definition_id") REFERENCES "habit_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "habit_records" ADD CONSTRAINT "habit_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "habit_records" ADD CONSTRAINT "habit_records_habit_definition_id_fkey" FOREIGN KEY ("habit_definition_id") REFERENCES "habit_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "finance_categories" ADD CONSTRAINT "finance_categories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "finance_categories" ADD CONSTRAINT "finance_categories_parent_category_id_fkey" FOREIGN KEY ("parent_category_id") REFERENCES "finance_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "finance_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "budgets" ADD CONSTRAINT "budgets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "finance_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "savings_targets" ADD CONSTRAINT "savings_targets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notes" ADD CONSTRAINT "notes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notes" ADD CONSTRAINT "notes_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "notes" ADD CONSTRAINT "notes_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "notes" ADD CONSTRAINT "notes_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "notes" ADD CONSTRAINT "notes_habit_definition_id_fkey" FOREIGN KEY ("habit_definition_id") REFERENCES "habit_definitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Custom PostgreSQL CHECK Constraints (Integrity Enforcement)

-- FR-NOTE-002: Enforce at most one parent relationship per note
ALTER TABLE "notes" ADD CONSTRAINT "check_note_single_parent" 
CHECK (num_nonnulls("task_id", "project_id", "goal_id", "habit_definition_id") <= 1);

-- AGENTS.md §5.2: Strictly supported currencies (USD, EGP, SYP)
ALTER TABLE "transactions" ADD CONSTRAINT "check_transaction_currency" 
CHECK ("currency" IN ('USD', 'EGP', 'SYP'));

ALTER TABLE "budgets" ADD CONSTRAINT "check_budget_currency" 
CHECK ("currency" IN ('USD', 'EGP', 'SYP'));

ALTER TABLE "savings_targets" ADD CONSTRAINT "check_savings_target_currency" 
CHECK ("currency" IN ('USD', 'EGP', 'SYP'));

-- AGENTS.md §5.1: Non-negative monetary amounts
ALTER TABLE "transactions" ADD CONSTRAINT "check_transaction_amount_positive" 
CHECK ("amount" >= 0);

ALTER TABLE "budgets" ADD CONSTRAINT "check_budget_amount_positive" 
CHECK ("amount" >= 0);

ALTER TABLE "savings_targets" ADD CONSTRAINT "check_savings_target_amounts_positive" 
CHECK ("target_amount" >= 0 AND "current_amount" >= 0);
