import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Database Migration SQL Verification (PostgreSQL)', () => {
  const migrationPath = path.resolve(__dirname, '../prisma/migrations/0_init/migration.sql');
  const sql = fs.readFileSync(migrationPath, 'utf-8');

  it('migration file exists and is populated', () => {
    expect(sql.length).toBeGreaterThan(1000);
  });

  it('enforces note single-parent CHECK constraint (FR-NOTE-002)', () => {
    expect(sql).toContain('check_note_single_parent');
    expect(sql).toMatch(
      /CHECK\s*\(\s*num_nonnulls\("task_id",\s*"project_id",\s*"goal_id",\s*"habit_definition_id"\)\s*<=\s*1\s*\)/i
    );
  });

  it('strictly enforces supported currencies (USD, EGP, SYP) without old SYP', () => {
    expect(sql).toContain('check_transaction_currency');
    expect(sql).toContain('check_budget_currency');
    expect(sql).toContain('check_savings_target_currency');
    expect(sql).toMatch(/CHECK\s*\(\s*"currency"\s+IN\s+\('USD',\s*'EGP',\s*'SYP'\)\s*\)/);
  });

  it('enforces non-negative monetary amounts (DECIMAL 14,2)', () => {
    expect(sql).toContain('check_transaction_amount_positive');
    expect(sql).toContain('check_budget_amount_positive');
    expect(sql).toContain('check_savings_target_amounts_positive');
    expect(sql).toContain('DECIMAL(14,2)');
  });

  it('enforces compound recurring-task duplicate prevention on (parent_task_id, due_date)', () => {
    expect(sql).toContain('tasks_parent_task_id_due_date_key');
    expect(sql).toMatch(
      /CREATE\s+UNIQUE\s+INDEX\s+"tasks_parent_task_id_due_date_key"\s+ON\s+"tasks"\s*\("parent_task_id",\s*"due_date"\)/i
    );
  });

  it('enforces compound uniqueness for monthly category budget per currency', () => {
    expect(sql).toContain('budgets_user_id_category_id_month_currency_key');
    expect(sql).toMatch(
      /CREATE\s+UNIQUE\s+INDEX\s+"budgets_user_id_category_id_month_currency_key"\s+ON\s+"budgets"\s*\("user_id",\s*"category_id",\s*"month",\s*"currency"\)/i
    );
  });

  it('configures ON DELETE SET NULL for note parent references', () => {
    expect(sql).toMatch(/ALTER TABLE "notes" ADD CONSTRAINT "notes_task_id_fkey"[^;]+ON DELETE SET NULL/);
    expect(sql).toMatch(/ALTER TABLE "notes" ADD CONSTRAINT "notes_project_id_fkey"[^;]+ON DELETE SET NULL/);
    expect(sql).toMatch(/ALTER TABLE "notes" ADD CONSTRAINT "notes_goal_id_fkey"[^;]+ON DELETE SET NULL/);
    expect(sql).toMatch(/ALTER TABLE "notes" ADD CONSTRAINT "notes_habit_definition_id_fkey"[^;]+ON DELETE SET NULL/);
  });

  it('includes persistent rate limiting table with key_hash index', () => {
    expect(sql).toContain('CREATE TABLE "rate_limits"');
    expect(sql).toContain('rate_limits_key_hash_key');
    expect(sql).toContain('rate_limits_expires_at_idx');
  });

  it('includes refresh tokens table with family_id and token_hash indexes', () => {
    expect(sql).toContain('CREATE TABLE "refresh_tokens"');
    expect(sql).toContain('refresh_tokens_token_hash_key');
    expect(sql).toContain('refresh_tokens_family_id_idx');
  });
});
