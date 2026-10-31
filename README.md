# Life OS

> **A private, unified personal life-management operating system.**  
> Organize responsibilities, replace unwanted habits with positive routines, track projects and measurable goals, and manage personal finances under complete data ownership and zero recurring infrastructure costs.

---

## 1. Product Overview

**Life OS** is an integrated personal management system designed for a single owner to centralize daily productivity, behavioral growth, and long-term planning. Unlike fragmented productivity suites, Life OS provides an interconnected workflow where daily tasks tie directly to broader milestones, goals reflect habit consistency, and financial decisions align with personal targets.

### Key Pillars
- **Dual Client Parity**: A responsive desktop/tablet web dashboard and an Android-first mobile application offering near-identical functional capabilities and a unified design language.
- **Integrated API on Vercel Hobby**: A single unified Next.js application in `apps/web` hosting both the responsive web frontend and the serverless backend API route handlers (`/api/*`), deployable to the **Vercel Hobby** free plan.
- **Separate Managed PostgreSQL with Local Fallback**: PostgreSQL is hosted on a separate managed provider evaluated during Phase 4, with mandatory connection pooling. A local Docker Compose PostgreSQL configuration provides a zero-cost, permanent self-hosted fallback.
- **Zero AI & Paid APIs**: Strictly deterministic and private. No third-party AI models, LLM calls, or paid SaaS API subscriptions.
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
| **Design System** | Apple-inspired Minimalist Design | Guided by [Emil Kowalski agent skills](https://github.com/emilkowalski/skills) (implemented in Phase 3) |
| **Development OS**| Windows 11 | Local development environment |

---

## 4. Current Status: Evidence-Reconciled Verification Matrix

> **Current Status: Verification Closure Completed (TASK-VERIFY-01 through TASK-VERIFY-07 Reconciled).**
> - **Completed & Fully Verified Phases**: Phase 0 (Requirements & Architecture), Phase 0.5 (UI Skills Evaluation), Phase 1 (Monorepo Scaffold), Phase 2 (Domain Contracts & Input Validation), Phase 3 (Shared Design System & UI Prototypes), Phase 4 (Database Schema, Authentication, API Client, and Neon Migration), and Phase 5 (Core Backend Modules verified on PostgreSQL 16 Alpine container in CI and PostgreSQL 18.6 locally).
> - **Phases Implemented with Local/CI Verification / Pending Specific Gates**:
>   - **Phase 6 (Comprehensive Web Dashboard)**: **Implemented & Verified** (37 route handlers, 35 Playwright tests, Next.js build clean with 29 routes, live Vercel Preview deployed; staging DB blocked pending isolated credentials).
>   - **Phase 7 (Mobile Client & Native OS Integrations)**: **Implemented & Build-Verified** (React Native app implemented, native modules integrated, 17 native tests pass, Hermes export clean; native Android Debug APK built and uploaded in GitHub Actions CI with Artifact ID `13057337573`; local emulator sideload ready).
> - **Phases Not Started**: Phase 8 (Sync & Offline), Phase 9 (Comprehensive Audits), and Phase 10 (Production Deployment) remain strictly **NOT STARTED**.
> - **Implemented Deliverables**:
>   - **Complete Web Dashboard Views**: Responsive Next.js 16 App Router application in `apps/web` featuring 10 views: Home (`/`), Tasks (`/tasks`), Projects (`/projects`), Goals (`/goals`), Habits (`/habits`), Finances (`/finances`), Notes (`/notes`), Settings (`/settings`), Login (`/login`), and Register (`/register`).
>   - **Native Android Mobile Application**: React Native + Expo SDK 58 mobile app in `apps/mobile` featuring genuine native integration with `expo-secure-store` (Keystore token encryption), `expo-local-authentication` (biometric prompt & type detection), `expo-notifications` (Android notification channels with bilingual localized reminders), and `@react-native-async-storage/async-storage` (preference persistence).
>   - **Design Token & UI Foundation**: Extended semantic design tokens (`tokens.css`), Apple-inspired interaction design, and 12 reusable accessible UI primitives (`Button`, `Input`, `Textarea`, `Select`, `Card`, `Badge`, `SegmentedControl`, `Dialog`, `Skeleton`, `EmptyState`, `ProgressBar`, `Toast`).
>   - **Dual Localization & Themes**: 100% translation key parity between English (`en`) and Arabic (`ar`) with true LTR/RTL structural layout mirroring; Light, Dark, and System theme switching with persisted user preferences (`PATCH /api/auth/me`).
>   - **Domain Logic**: Schedule-anchored recurring tasks; dynamic project progress and milestone metrics; non-punitive habit check-ins and neutral slip reflections with mandatory bilingual medical disclaimer; strict multi-currency isolation for `USD`, `EGP`, and New `SYP` (exact decimal math, no cross-currency mixing, zero old-denomination logic); safe Markdown editing and sanitization; full JSON data export (`FR-DATA-001`) and protected account erasure confirmation workflow (`FR-DATA-003`).
>   - **Security, Auth & Interception**: Next.js 16 request interceptor (`apps/web/src/proxy.ts`), HttpOnly/SameSite cookie session handling, and server-side authorization enforcement on all API routes.
> - **Verification Evidence & Test Distinctions**:
>   - **Continuous Integration**: Automated GitHub Actions workflow (`.github/workflows/ci.yml`) runs on push and pull requests with an ephemeral PostgreSQL 16 container and dedicated Android native build job; **VERIFIED** on remote runner (Run ID `41239967450`, Jobs `124651650003` and `124652136513` 100% green; built and uploaded `lifeos-app-debug` APK artifact).
>   - **Real PostgreSQL Integration Suite**: 22 passing tests (`pnpm test:integration:db`), verifying multi-connection persistence, cascading account erasure across all 16 user tables, foreign-key cascade & SetNull integrity, single-parent and currency check constraints, compound recurring task uniqueness, and transaction rollback on both PostgreSQL 18.6 locally and PostgreSQL 16 Alpine in CI.
>   - **Unit & Route-Handler Test Suite**: 439 passing tests across 59 test files (100% green via `pnpm test`), executed across shared packages, web route handlers, and mobile client components (including 17 genuine native-service tests). Total automated tests passing: 461 tests across 60 files.
>   - **Playwright Browser Suite**: 35 passing automated browser tests across 5 spec files (`pnpm --filter @lifeos/web test:e2e`).
>   - **API Parity Level**: All 37 API route handlers and supported HTTP methods compile cleanly and map to `@lifeos/api-client` methods with static type safety.
>   - **Typecheck & Lint**: Monorepo typecheck clean across all 8 packages (`pnpm typecheck`); ESLint clean with zero errors/warnings (`pnpm lint:web`).
>   - **Production Compilation**: Successful Next.js 16 Turbopack production build (`pnpm build:web`, 29 routes).
>   - **Mobile Hermes Export**: Succeeded bundling 1297 modules and 26 assets to Hermes Android bytecode (`apps/mobile/dist`).
>   - **Native Android APK Build**: Verified in CI with Gradle 8.12 (`BUILD SUCCESSFUL in 16m 41s`). Produced 132 MB `app-debug.apk` with SHA256 `b10bce25...`, uploaded as GitHub Actions Artifact ID `13057337573`.
>   - **Expo Doctor Compatibility**: Verified clean with zero package version mismatches (`expo install --check` reports clean).
>   - **Accessibility (A11y) Coverage**: Automated Axe-core WCAG 2.1 AA scans verified zero critical and zero serious violations across all primary views.
>   - **Privacy Verification (`FR-DATA-002`)**: Static code and dependency audit confirms zero tracking SDKs, telemetry, session replay, or external crash reporters. Outbound network traffic audited: zero external endpoints.
> - **Reconciled Verification Task Status**:
>   - `TASK-VERIFY-01`: GitHub Actions CI Baseline — **VERIFIED** (Remote Run ID `41239967450`, Jobs `124651650003` & `124652136513` 100% green).
>   - `TASK-VERIFY-02`: Real PostgreSQL Integration & Cascade Testing — **VERIFIED** (22/22 green on PG 18.6 and PG 16 container).
>   - `TASK-VERIFY-03`: Prisma Schema and Migration Alignment — **VERIFIED** (`No difference detected.`).
>   - `TASK-VERIFY-04`: Genuine Native Android Capability Implementation — **BUILD VERIFIED** (Genuine native APIs, 17 unit tests, and genuine native Android Debug APK built in CI; local emulator sideload documented).
>   - `TASK-VERIFY-05`: Expo SDK Dependency Alignment — **VERIFIED** (`Dependencies are up to date`).
>   - `TASK-VERIFY-06`: Isolated Staging Deployment & Runtime Network Privacy Inspection — **PARTIALLY VERIFIED** (Live Preview & Zero-Telemetry verified; Staging DB BLOCKED pending credentials).
>   - `TASK-VERIFY-07`: Complete Documentation Reconciliation & Final Report — **VERIFIED** (Evidence-reconciled).

Implementation proceeds sequentially through the phases defined in the [Roadmap](file:///c:/Users/Emad/Desktop/LifeOS/docs/PHASES/ROADMAP.md).

---

## 5. Documentation Sitemap

Every aspect of Life OS is comprehensively documented in the following files:

| Document | Description |
| :--- | :--- |
| [AGENTS.md](file:///c:/Users/Emad/Desktop/LifeOS/AGENTS.md) | Persistent rules, guardrails, hosting rules, and currency standards for AI agents and developers. |
| [docs/PROJECT.md](file:///c:/Users/Emad/Desktop/LifeOS/docs/PROJECT.md) | Comprehensive project overview, domain models, architectural design, and operational strategy. |
| [docs/REQUIREMENTS.md](file:///c:/Users/Emad/Desktop/LifeOS/docs/REQUIREMENTS.md) | Formal, testable functional and non-functional requirements with stable identifiers. |
| [docs/PHASES/ROADMAP.md](file:///c:/Users/Emad/Desktop/LifeOS/docs/PHASES/ROADMAP.md) | Eleven-phase implementation plan (Phase 0 to Phase 10) with explicit exit criteria. |
| [docs/ADR/0001-initial-architecture.md](file:///c:/Users/Emad/Desktop/LifeOS/docs/ADR/0001-initial-architecture.md) | Architecture Decision Record evaluating Vercel Hobby hosting, integrated API topology, and currency standards. |
| [docs/DEVELOPMENT_LOG.md](file:///c:/Users/Emad/Desktop/LifeOS/docs/DEVELOPMENT_LOG.md) | Chronological log of decisions, verification steps, and phase milestones. |

---

## 6. Development & Verification Commands

Baseline development and verification commands for the Life OS monorepo:

### Prerequisites
- **Node.js**: v24.x (v24.12.0 recommended)
- **Package Manager**: `pnpm` v11.22.0
- **PostgreSQL**: Local PostgreSQL 16+ daemon or Docker container (`127.0.0.1:55432`)
- **Android Development**: Android SDK Platform-Tools (API 35/36) and Android Studio / Emulator
- **Vercel CLI**: For Preview deployment inspection

### Essential Commands
```powershell
# Install all dependencies with frozen lockfile
pnpm install --frozen-lockfile

# Typecheck across all workspace packages
pnpm typecheck

# Lint web application
pnpm lint:web

# Execute full unit & route-handler test suite (439 tests)
pnpm test

# Execute real PostgreSQL integration test suite (22 tests against local PostgreSQL)
pnpm test:integration:db

# Build web application for production (Next.js 16 App Router)
pnpm build:web

# Bundle Android mobile application to Hermes bytecode (Expo SDK 58)
pnpm --filter @lifeos/mobile exec expo export --platform android
```

---

## 7. License and Data Privacy

Life OS is personal, private software. All user data remains entirely under the owner's control. Third-party data telemetry, external AI tracking, and cloud vendor lock-in are strictly excluded by design.
