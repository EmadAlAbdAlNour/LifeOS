-- New/unconfigured profiles start their weeks on Saturday.
-- Existing explicit preferences (Sunday/Monday/Saturday) are not rewritten.
ALTER TABLE "user_preferences"
  ALTER COLUMN "week_starts_on" SET DEFAULT 6;
