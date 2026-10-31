# Remaining Verification: Neon Staging and Vercel Preview Connectivity

## 1. Executive Summary

This document details the audit and status of the isolated **Neon Staging** database and **Vercel Preview** environment connectivity for Life OS.

In strict adherence to the project's persistent safety rules (`AGENTS.md` Section 6.5 and prompt guardrails), the production database (`lifeos-db`) must be completely isolated and protected at all times. Preview deployments must never be connected to Production credentials or databases.

An audit was performed across both the **Vercel CLI** (v59.5.0) and the **Neon CLI** (`neonctl` v8.15.1) to determine if an isolated Staging database could be provisioned and bound to Vercel Preview.

**Current Status:** **BLOCKED**  
**Justification:** Local environment lacks administrative Neon API credentials (`NEON_API_KEY`), and Vercel currently scopes database environment variables exclusively to `Production`. Binding Preview to Production was explicitly rejected to protect the integrity and security of production user data.

---

## 2. Infrastructure Audit Evidence

### 2.1 Vercel Project Environment Variables
Inspection of the `lifeos` project on Vercel (`vercel env ls --project lifeos`) yielded the following configuration:

```text
> Environment Variables found for emadalabedalnours-projects/lifeos

 name                        value     type                environments        created    
 JWT_SECRET                  Hidden    Sensitive           Production          3d ago     
 RATE_LIMIT_HASH_SECRET      Hidden    Sensitive           Production          3d ago     
 DATABASE_URL                Hidden    Sensitive           Production          3d ago     
 POSTGRES_HOST               Hidden    Sensitive           Production          3d ago     
 POSTGRES_URL                Hidden    Sensitive           Production          3d ago     
 NEON_PROJECT_ID             Hidden    Sensitive           Production          3d ago     
 PGPASSWORD                  Hidden    Sensitive           Production          3d ago     
 NEON_AUTH_BASE_URL          Hidden    Sensitive           Production          3d ago     
 PGHOST_UNPOOLED             Hidden    Sensitive           Production          3d ago     
 PGUSER                      Hidden    Sensitive           Production          3d ago     
 POSTGRES_USER               Hidden    Sensitive           Production          3d ago     
 POSTGRES_PRISMA_URL         Hidden    Sensitive           Production          3d ago     
 POSTGRES_PASSWORD           Hidden    Sensitive           Production          3d ago     
 POSTGRES_URL_NO_SSL         Hidden    Sensitive           Production          3d ago     
 POSTGRES_URL_NON_POOLING    Hidden    Sensitive           Production          3d ago     
 VITE_NEON_AUTH_URL          Hidden    Sensitive           Production          3d ago     
 PGHOST                      Hidden    Sensitive           Production          3d ago     
 DATABASE_URL_UNPOOLED       Hidden    Sensitive           Production          3d ago     
 PGDATABASE                  Hidden    Sensitive           Production          3d ago     
 POSTGRES_DATABASE           Hidden    Sensitive           Production          3d ago     
```

**Key Findings:**
1. **Zero Preview Variables**: Not a single database connection string or authentication secret is scoped to the `Preview` environment.
2. **Production-Only Isolation**: All 20 configured variables are locked to `Production`.
3. Consequently, any Vercel Preview deployment of `apps/web` running on a branch or PR cannot establish a database connection without explicitly defined Preview variables.

---

### 2.2 Neon Administrative CLI Audit
Inspection of the Neon CLI (`npx --yes neonctl me`) yielded:

```text
Not signed in: profile "DEFAULT" has no stored credential.
Run `neon login --profile DEFAULT` to sign in, or use an API key with --api-key or NEON_API_KEY.
```

**Key Findings:**
1. Neither `NEON_API_KEY` nor stored OAuth session tokens exist in the local execution shell.
2. Provisioning an isolated Staging project or a dedicated Staging branch via `neonctl` cannot be performed non-interactively without user authorization.
3. Automatically upgrading the hosting tier or attempting to reuse the production database would violate `AGENTS.md` Sections 2.1, 2.6, and 6.5.

---

## 3. Boundary and Safety Analysis

| Risk | Mitigation Applied | Compliance Status |
| :--- | :--- | :---: |
| **Accidental Production Database Wipe** | Refused to execute synthetic data tests or wipe tests against Production database | **STRICTLY SATISFIED** |
| **Preview-to-Production Bleed** | Refused to copy Production `DATABASE_URL` into Vercel Preview environment | **STRICTLY SATISFIED** |
| **Paid API / Hosting Upgrade** | Refused to upgrade Neon or Vercel plans; operated strictly within zero-cost constraints | **STRICTLY SATISFIED** |
| **Unverified Speculation** | Recorded actual CLI output and marked capability as BLOCKED rather than falsely claiming verified | **STRICTLY SATISFIED** |

---

## 4. Remediation Checklist for Staging Activation

When administrative access to Neon is configured, execute the following non-destructive onboarding sequence:

1. **Provision Isolated Neon Staging Branch**:
   ```bash
   neonctl branches create --name staging --project-id <NEON_PROJECT_ID>
   ```
2. **Set Vercel Preview Environment Variables**:
   Add the staging pooled and unpooled connection URLs to Vercel scoped **exclusively to Preview**:
   ```bash
   vercel env add DATABASE_URL preview
   vercel env add DIRECT_URL preview
   vercel env add JWT_SECRET preview
   vercel env add RATE_LIMIT_HASH_SECRET preview
   ```
3. **Deploy Prisma Migrations to Staging Branch**:
   ```bash
   DATABASE_URL="<STAGING_DIRECT_URL>" pnpm --filter @lifeos/database exec prisma migrate deploy
   ```
4. **Execute Verification Test Matrix**:
   - Verify `/api/health` returns `200 OK` with database health status `connected`.
   - Execute synthetic user registration, login, habit creation, and account erasure workflows against the Preview URL.

---

## 5. Verification Classification

- **Staging Database Isolation**: **BLOCKED** (Pending user-provided `NEON_API_KEY` or Neon Staging connection string).
- **Production Protection**: **VERIFIED** (Production database remains completely intact, unmutated, and isolated).
