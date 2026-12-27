# Life OS

> **A private, unified personal life-management operating system.**  
> Organize responsibilities, replace unwanted habits with positive routines, track projects and measurable goals, and manage personal finances under complete data ownership and zero recurring infrastructure costs.

---

## 1. Product Overview

**Life OS** is an integrated personal management system designed for a single owner to centralize daily productivity, behavioral growth, and long-term planning. Unlike fragmented productivity suites, Life OS provides an interconnected workflow where daily tasks tie directly to broader milestones, goals reflect habit consistency, and financial decisions align with personal targets.

### Key Pillars
- **Dual Client Parity**: A responsive desktop/tablet web dashboard and an Android-first mobile application offering near-identical functional capabilities and a unified design language.
- **Integrated API on Vercel Hobby**: A single unified Next.js application in `apps/web` hosting both the responsive web frontend and the serverless backend API route handlers (`/api/*`), deployable to the **Vercel Hobby** free plan.
- **Separate Managed PostgreSQL with Local Fallback**: PostgreSQL is hosted on a separate managed provider (Neon PostgreSQL) with mandatory connection pooling. A local Docker Compose PostgreSQL configuration provides a zero-cost, permanent self-hosted fallback.
- **AI Only in Smart Capture**: Deterministic everywhere else. Smart Capture may use an AI fallback for interpretation with user confirmation (ADR-0002); no other AI/LLM features, no paid SaaS API subscriptions.
- **Target Zero Recurring Infrastructure Cost**: Architected to operate within free-tier boundaries (Vercel Hobby + verified managed PostgreSQL free tier). Does not assume cloud providers will remain free indefinitely.
- **Three Supported Currencies**: Full day-one financial management in US Dollars (`USD`), Egyptian Pounds (`EGP`), and New Syrian Pounds (`SYP`) using exact `DECIMAL(14, 2)` precision and strict currency isolation (no cross-currency mixing, synthetic exchange rates, or old-denomination logic).
- **Habit Modification Core**: Evidence-based habit replacement architecture that pairs the cessation of unwanted habits with positive replacement behaviors—free from punitive streak resets or shame-based mechanics.
- **Day-One English & Arabic Localization**: Full bilingual support featuring true LTR (Left-to-Right) and RTL (Right-to-Left) structural layout mirroring, bidirectional text isolation, and localized formatting.
- **Day-One Light & Dark Appearance**: Apple-inspired minimalist interface adhering to WCAG 2.1 AA contrast standards across both themes.
- **Absolute Data Ownership**: Fully private personal data with complete JSON export and zero external telemetry.

---

## 2. High-Level System Architecture

```mermaid
graph TD
    subgraph Hosting ["Vercel Hobby Deployment (apps/web)"]
        Web["Web Dashboard (Next.js App Router)"]
        API["Integrated Backend API (Route Handlers /api/*)"]
        Web -->|Same-Origin Internal Calls| API
    end

    subgraph MobileApp ["Mobile Client (apps/mobile)"]
        Mobile["React Native + Expo App (Android Primary)"]
    end

    subgraph SharedPackages ["Shared Monorepo Packages"]
        Contracts["packages/contracts (API DTOs & Types)"]
        Validation["packages/validation (Zod Schemas)"]
        ApiClient["packages/api-client (Typed Fetch Client)"]
        Tokens["packages/design-tokens (Color, Space, Typography)"]
        Database["packages/database (Prisma Schema & Client)"]
        Config["packages/config (Shared Lint & TS Configs)"]
    end

    subgraph DataTier ["Data Tier (Neon PostgreSQL & Local Fallback)"]
        Pooler["Neon Connection Pooler (PgBouncer)"]
        ManagedDB[("Neon Managed PostgreSQL")]
        DockerDB[("Local Docker PostgreSQL Fallback")]
        Pooler --> ManagedDB
    end

    Mobile -->|HTTPS / REST| API
    Web -.->|Imports| Contracts
    Web -.->|Imports| Validation
    Web -.->|Imports| ApiClient
    Web -.->|Imports| Tokens
    Mobile -.->|Imports| Contracts
    Mobile -.->|Imports| Validation
    Mobile -.->|Imports| ApiClient
    Mobile -.->|Imports| Tokens
    API -.->|Imports| Contracts
    API -.->|Imports| Validation
    API --> Database
    Database -->|DATABASE_URL via Pooler| Pooler
    Database -.->|Fallback Connection| DockerDB

    classDef host fill:#e3f2fd,stroke:#1565c0,stroke-width:2px;
    classDef client fill:#e1f5fe,stroke:#0288d1,stroke-width:2px;
    classDef shared fill:#ede7f6,stroke:#512da8,stroke-width:2px;
    classDef db fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px;
    class Hosting,Web,API host;
    class Mobile client;
    class Contracts,Validation,ApiClient,Tokens,Database,Config shared;
    class Pooler,ManagedDB,DockerDB db;
```

---

## 3. Technology Direction

| Layer | Selected / Proposed Technology | Notes |
| :--- | :--- | :--- |
| **Web Client** | Next.js + TypeScript | Server-rendered & client-rendered views, responsive desktop/tablet layouts |
| **Backend API** | Next.js Route Handlers (`/api/*`) | Co-located in `apps/web`, deployable to Vercel Hobby serverless runtime |
| **Mobile Client** | React Native + Expo + TypeScript | Android-primary target, cross-platform capable (iOS ready) |
| **Hosting Target** | Vercel Hobby (Free Plan) | Deploys web frontend and backend API under a single unified project |
| **Database** | Neon PostgreSQL | Managed provider with serverless transaction pooler and local Docker fallback |
| **ORM** | Prisma ORM v7 | Declarative schema, migrations, `prisma.config.ts`, and `@prisma/adapter-neon` |
| **Authentication**| JWT + Refresh Tokens | Stateless JWT access tokens + rotated/revoked refresh tokens in DB; `bcrypt` $\ge 12$ |
| **API Client** | `packages/api-client` | Dedicated typed fetch abstraction shared across web and mobile |
| **Monorepo** | pnpm + Turborepo | Shared validation (Zod), DTO contracts, design tokens, and database package |
| **Currencies** | USD, EGP, SYP | Day-one support (New Syrian Pound only) with `DECIMAL(14, 2)` precision & strict isolation |
| **Design System** | Apple-inspired Minimalist Design | Guided by [Emil Kowalski agent skills](https://github.com/emilkowalski/skills) |
| **Development OS**| Windows 11 | Local development environment |

---

## 4. Current Status: Evidence-Reconciled Verification Matrix

> **Current Status: Post-Audit Remediation Implemented & Verified.**
> - **Production Verified**:
>   - Web Application: Deployed and live on Vercel Production (`https://emad-lifeos.vercel.app`).
>   - Database: Production PostgreSQL running on Neon (`lifeos-db`), verified aligned with baseline Prisma migrations.
>   - Distribution Channel: Standalone Android Release APKs hosted on Vercel Blob with public download view (`/download`) and SHA-256 verification.
> - **CI Verified**:
>   - GitHub Actions CI workflow (`.github/workflows/ci.yml`) runs on push and pull requests with an ephemeral PostgreSQL 16 Alpine container, Playwright Chromium E2E/WCAG test step, and dedicated Android native build job.
> - **Locally Tested**:
>   - **Authentication Stabilization**: Single-flight token refresh coordination, automatic 401 retry, definitive 401 failure credential wipe, and transient error/403/429 token preservation (`packages/api-client/test/token-refresh.test.ts`, 6 tests; `apps/mobile/test/auth-guard.test.ts`, 6 tests).
>   - **CSRF / Native Mobile Separation**: Ambient cookies enforce strict CSRF origin validation; native mobile body-token refresh requests without browser origin headers are safely permitted and rate-limited (`apps/web/test/api/auth-routes.test.ts`, 21 tests).
>   - **Route Guards**: Next.js 16 edge route proxy (`apps/web/src/proxy.ts`) and Expo Router auth bootstrap guards (`app/index.tsx` and `app/(tabs)/_layout.tsx`) prevent unauthenticated flashes.
>   - **Playwright Test Suite**: 35 passed across 5 spec files (100% green).
>   - **Database Backup & Disaster Recovery**: `scripts/backup-db.mjs` (enforces full `pg_dump` schema/data export + authenticated AES-256-GCM encryption + SHA-256 manifests) and `scripts/restore-db.mjs` (enforces strict disposable database safety guards and checksum validation). Disaster recovery drill executed against local disposable PostgreSQL 18.6 engine (`127.0.0.1:55432`).
>   - **Monorepo Test Suite**: 485 unit/route tests across 67 test files (`pnpm test`); 22 database integration tests (`pnpm test:integration:db`).
>   - **Linter & Typecheck**: ESLint web gate passed cleanly (0 errors); TypeScript typecheck clean across 7/7 packages.
> - **Device Verified**:
>   - Build 23 sideload launch confirmed on real physical Android hardware without Metro development server.
> - **Blocked by Owner Configuration**:
>   - Official signed Build 24 publication requires owner to configure `ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, and `KEY_PASSWORD` in GitHub Actions secrets.
>   - Automated CI database backup requires owner to configure `DIRECT_URL` and `BACKUP_ENCRYPTION_KEY` in GitHub Actions secrets.
> - **Phase Statuses**:
>   - Phase 0 to Phase 6: **Complete & Verified**.
>   - Phase 7: **Implemented & Build-Verified** (React Native app complete, native modules integrated, unit tests passing, Hermes export verified, debug build verified on device; official signed release verification pending owner secrets configuration).
>   - Phase 8: Strictly **NOT STARTED**.
>   - Connected System evolution: implemented on branch `feat/connected-system`, pending verification/CI/PR and owner merge (ADR-0002); not production.

---

## 5. Development & Verification Commands

### Prerequisites
- **Node.js**: v24.x (v24.12.0 recommended)
- **Package Manager**: `pnpm` v11.22.0
- **PostgreSQL**: Local PostgreSQL 16+ daemon or Docker container (`127.0.0.1:55432`)
- **Android Development**: Android SDK Platform-Tools (API 35/36) and Android Studio / Emulator

### Essential Commands
```powershell
# Install all dependencies with frozen lockfile
pnpm install --frozen-lockfile

# Typecheck across all workspace packages (7/7 packages clean)
pnpm typecheck

# Lint web application (ESLint 9 Next.js Core Web Vitals)
pnpm lint:web

# Execute full unit & route-handler test suite (485 tests across 67 suites)
pnpm test

# Execute real PostgreSQL integration test suite (22 tests against local disposable PostgreSQL)
pnpm test:integration:db

# Execute Playwright E2E and WCAG 2.1 AA automated accessibility tests (35 tests)
pnpm test:e2e

# Build web application for production (Next.js 16 App Router)
pnpm build:web

# Bundle Android mobile application to Hermes bytecode (Expo SDK 58)
pnpm --filter @lifeos/mobile exec expo export --platform android

# Run encrypted database backup snapshot (AES-256-GCM)
node scripts/backup-db.mjs --encryption-key "secret-passphrase" --out-dir ./backups --retention 7

# Run disaster recovery restore drill (strictly against local disposable DB)
node scripts/restore-db.mjs --file backups/<dump>.sql.enc --encryption-key "secret-passphrase" --url "postgresql://postgres@127.0.0.1:55432/lifeos_test"
```

---

## 6. Android Release Signing & Upgrade Migration Notice

### Upgrade Notice for Build 23 Users
Historical builds (such as Build 23) were signed with the default development certificate (`androiddebugkey`). Starting with Build 24, all production releases are signed with the permanent official Life OS release keystore (`lifeos-release-key`).

Because Android enforces signature continuity across updates:
1. Users who have Build 23 installed must **uninstall** it before installing Build 24 or newer.
2. Subsequent updates (Build 24 -> Build 25+) will install seamlessly in-place.
3. Official SHA-256 release certificate fingerprint:
   `69:5C:FC:B1:9A:E1:E0:6B:5D:12:B8:55:48:DE:34:D0:BA:63:65:94:57:D6:AE:DD:E8:06:28:5E:83:37:6B:46`

---

## 7. License and Data Privacy

Life OS is personal, private software. All user data remains entirely under the owner's control. Third-party data telemetry and cloud vendor lock-in are strictly excluded by design (**FR-DATA-002**); AI use is confined to Smart Capture interpretation (ADR-0002).
