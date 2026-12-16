# Life OS: Phase 8 — Production Database Migration & Readiness Audit (Neon `lifeos-db`)

**Scope:** Production Database Architecture Audit, Migration Verification, Disaster Recovery & Rollback Protocols  
**Status:** **REPORT-ONLY (Zero Destructive Operations)**  
**Branch:** `chore/lifeos-verify-01-07`  
**Date:** 2026-10-31  
**Target Database:** Neon Managed PostgreSQL (`lifeos-db`)  

---

## 1. Executive Summary

This report establishes the production readiness and migration baseline for the Life OS PostgreSQL database hosted on **Neon** (`lifeos-db`). In accordance with Rule 2.4 and Rule 0 (Critical safety rules), **no live migrations, schema pushes, resets, or data modifications were executed during this audit**.

### Baseline Findings:
1. **Schema-to-Migration Parity**: `packages/database/prisma/schema.prisma` and the version-controlled baseline migration `packages/database/prisma/migrations/0_init/migration.sql` are in **100% agreement** (`prisma migrate diff` confirmed `No difference detected.`).
2. **Deterministic Monetary Architecture**: All monetary figures are strictly persisted as `NUMERIC(14, 2)` mapped to `Prisma.Decimal`, with ISO currency codes (`USD`, `EGP`, `SYP` New Syrian Pound only) tagged on every record.
3. **Data Protection & Cascading Erasure**: All domain tables enforce foreign-key constraints referencing `User.id` with `onDelete: Cascade`, guaranteeing total erasure compliance upon user wipe requests (`POST /api/data/wipe`).
4. **Neon Connection Pooling**: Production environment utilizes Neon's pgBouncer transaction pooler for serverless Vercel execution (`DATABASE_URL`), while schema migrations require the non-pooled direct endpoint (`DIRECT_URL`).

---

## 2. Production Database Schema Inventory

The database schema defines 12 relational models across personal management domains:

| Table Name | Primary Key | Critical Foreign Keys | Precision / Integrity Constraints |
| :--- | :--- | :--- | :--- |
| `users` | `id` (UUID) | None | Unique `email`, bcrypt `password_hash`, user preferences |
| `refresh_tokens` | `id` (UUID) | `userId` → `users.id` (Cascade) | Unique `token_hash`, `expires_at`, `revoked_at` |
| `tasks` | `id` (UUID) | `userId` → `users.id` (Cascade) | Recurrence rule, priority, status enum |
| `habits` | `id` (UUID) | `userId` → `users.id` (Cascade) | Replacement habit model, frequency, reminder time |
| `habit_records` | `id` (UUID) | `habitId` → `habits.id` (Cascade) | Non-punitive completion logging, trigger context |
| `goals` | `id` (UUID) | `userId` → `users.id` (Cascade) | Target date, priority, progress metrics |
| `goal_milestones` | `id` (UUID) | `goalId` → `goals.id` (Cascade) | Sequential ordering, completion timestamp |
| `projects` | `id` (UUID) | `userId` → `users.id` (Cascade) | Status, target completion date |
| `project_milestones`| `id` (UUID) | `projectId` → `projects.id` (Cascade) | Milestone ordering, status |
| `financial_categories`| `id` (UUID) | `userId` → `users.id` (Cascade) | Category classification, budget associations |
| `financial_transactions`| `id` (UUID) | `userId` → `users.id` (Cascade) | **`NUMERIC(14, 2)`**, ISO currency code (`USD`/`EGP`/`SYP`) |
| `budgets` | `id` (UUID) | `userId` → `users.id` (Cascade) | **`NUMERIC(14, 2)`**, currency isolation, monthly period |
| `savings_targets` | `id` (UUID) | `userId` → `users.id` (Cascade) | **`NUMERIC(14, 2)`**, currency tagging, target date |
| `notes` | `id` (UUID) | `userId` → `users.id` (Cascade) | `tags TEXT[] DEFAULT ARRAY[]::TEXT[]`, Markdown content |

---

## 3. Migration Deployment Protocol for Neon Production

### 3.1 Strict Prohibition
- **NEVER** run `prisma db push` in production.
- **NEVER** run `prisma migrate reset` in production or staging.
- **NEVER** connect integration tests or test harnesses to `lifeos-db`.

### 3.2 Pre-Migration Backup & Branching Protocol
Neon supports instantaneous copy-on-write branching without downtime or storage overhead:
1. **Create Pre-Migration Branch**:
   Before deploying any new migration to the production branch (`main`), create an instant point-in-time branch via Neon CLI or Console:
   ```bash
   neon branches create --name backup-pre-migration-$(date +%Y%m%d%H%M)
   ```
2. **Dry-Run on Ephemeral Branch**:
   Deploy the migration to the backup branch first to verify DDL execution:
   ```bash
   pnpm --filter @lifeos/database exec prisma migrate deploy
   ```
3. **Deploy to Production Branch**:
   Only after ephemeral branch verification succeeds, run `prisma migrate deploy` against the production `DIRECT_URL`.

### 3.3 Rollback & Disaster Recovery Procedure
If a migration fails or unexpected regression occurs:
1. **Immediate Compute Re-pointing**: Update Vercel environment variables `DATABASE_URL` and `DIRECT_URL` to point to the pre-migration snapshot branch created in Step 3.2.
2. **Re-deploy Web API**: Redeploy Vercel application to clear connection pools.
3. **Zero Data Loss Guarantee**: Because Neon branching utilizes copy-on-write WAL snapshots, the pre-migration state is preserved byte-for-byte.

---

## 4. Connection Pooling & Hobby Tier Limits

- **Transaction Pooler Endpoint (`DATABASE_URL`)**:
  - Connects to Neon pgBouncer port 6543 (`-pooler` subdomain).
  - Designed for high-concurrency, short-lived Vercel serverless functions.
  - Connection pooling parameter: `?pgbouncer=true&connection_limit=10`.
- **Direct Endpoint (`DIRECT_URL`)**:
  - Connects directly to PostgreSQL port 5432 (`-direct` or root domain).
  - Strictly reserved for Prisma CLI migration commands (`prisma migrate deploy`).
  - Never exposed to client applications or general web API routes.
