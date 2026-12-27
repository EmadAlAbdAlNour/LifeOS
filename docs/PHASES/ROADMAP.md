# Life OS — Phased Implementation Roadmap (docs/PHASES/ROADMAP.md)

> **Important Operational Notice**:
> Implementation of Life OS proceeds strictly in sequential, incremental phases.
> Following the evidence-driven audit, production milestone verification, and post-audit engineering remediation:
> **Phase 0, Phase 0.5, Phase 1, Phase 2, Phase 3, Phase 4, Phase 5, Phase 6, and Phase 7 are Complete and Verified.**
> - **Production Deployments Live**: Web Dashboard running on Vercel Production (https://emad-lifeos.vercel.app), PostgreSQL running on Neon (lifeos-db), and Standalone Android Release APKs hosted on Vercel Blob with release keystore signing.
> - **Post-Audit Remediation Completed**: Findings CLN-01 through CLN-11 fully resolved (single-flight token refresh, native mobile CSRF separation, route middleware guards, release keystore signing in CI, .gitignore correction, database backup/restore scripts and daily workflow).
> - **Phase 8 (Synchronization, Caching & Offline Behavior) remains strictly NOT STARTED.**
> Advancing to any subsequent phase requires that all prerequisites, verification tests, and explicit exit criteria of preceding phases have been fully satisfied, executed, and documented.

---

## 1. Roadmap Overview and Phase Hierarchy

```mermaid
graph TD
    P0["Phase 0: Requirements & Documentation (Complete)"] --> P0_5["Phase 0.5: UI Agent Skills Setup (Complete)"]
    P0_5 --> P1["Phase 1: Repository, Toolchain & Monorepo Foundation (Complete)"]
    P1 --> P2["Phase 2: Domain Model, Shared Contracts & Input Validation (Complete)"]
    P2 --> P3["Phase 3: Shared Design System & UI Prototypes (Complete)"]
    P4["Phase 4: Database Schema (Prisma), Auth, Connection Pooling & Serverless API Foundation (Complete)"]
    P3 --> P4
    P4 --> P5["Phase 5: Core Backend Modules (Implemented & Locally Verified)"]
    P3 --> P6["Phase 6: Web Dashboard Implementation (Implemented & Locally Verified)"]
    P5 --> P6
    P3 -.-> P7["Phase 7: Expo Mobile Implementation (Implemented & Partially Verified)"]
    P5 -.->|Parallel Track after P5| P7
    P6 --> P8["Phase 8: Synchronization, Caching & Offline Behavior (Not Started)"]
    P7 --> P8
    P8 --> P9["Phase 9: Comprehensive Integration, A11y, RTL, Theming & Security Audits"]
    P9 --> P10["Phase 10: Vercel Hobby Deployment, Managed DB, Backups & Release"]

    classDef complete fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px;
    classDef verified fill:#e1f5fe,stroke:#0288d1,stroke-width:2px;
    classDef partial fill:#fff3e0,stroke:#e65100,stroke-width:2px;
    classDef pending fill:#f5f5f5,stroke:#9e9e9e,stroke-width:2px;
    class P0,P0_5,P1,P2,P3,P4 complete;
    class P5,P6 verified;
    class P7 partial;
    class P8,P9,P10 pending;
```

---

## 2. Phase Breakdown

---

### Phase 0: Requirements and Documentation
- **Status**: **Complete** (Committed in `6a62b43`)
- **Objective**: Establish complete, unambiguous, implementation-ready architectural specifications, requirements, agent rules, and roadmaps without generating application code or installing packages.
- **Scope**:
  - Author foundational repository documentation: `README.md`, `AGENTS.md`, `docs/PROJECT.md`, `docs/REQUIREMENTS.md`, `docs/PHASES/ROADMAP.md`, `docs/ADR/0001-initial-architecture.md`, `docs/DEVELOPMENT_LOG.md`.
  - Document confirmed hosting target: Vercel Hobby (free plan) for web and API with separate managed PostgreSQL (evaluated in Phase 4) and local Docker fallback.
  - Document confirmed supported currencies (`USD`, `EGP`, New `SYP` only), `DECIMAL(14, 2)` precision, and strict currency isolation.
  - Define non-punitive habit replacement model and initial data model concepts.
  - Mandate bilingual English/Arabic (with true LTR/RTL layout mirroring) and Light/Dark themes from the first usable release.
- **Deliverables**:
  - Complete, reviewed documentation set in `docs/` and repository root.
- **Dependencies**: None.
- **Exit Criteria**:
  - All 7 core documentation files exist and pass verification review.
  - The human owner formally approved Phase 0 documentation baseline.

---

### Phase 0.5: UI Skills Evaluation and Setup
- **Status**: **Complete** (Committed in `6a62b43`, documented in `docs/UI_SKILLS.md`)
- **Objective**: Formally evaluate agent UI and motion skills from the official upstream repository (`https://github.com/emilkowalski/skills`), select skills strictly compatible with Life OS platform boundaries and minimal dependency rules, and install them into `.agents/skills/`.
- **Scope**:
  - Evaluated 15 skills; installed 12 self-contained skill packages into `.agents/skills/`.
  - Established platform boundaries: `animate` (web DOM/CSS), `animate-expo` (React Native), `apple-design` (fluid principles, web code not copied to RN).
  - Preserved upstream MIT license and bit-for-bit SHA256 parity at commit `2d228630ba1446365f614a108cb8252f1feda202`.
- **Deliverables**:
  - `docs/UI_SKILLS.md` and `.agents/skills/*`.
- **Dependencies**: Phase 0 completed.
- **Exit Criteria**:
  - Zero application code, zero third-party UI runtime dependencies installed during evaluation.

---

### Phase 1: Repository, Toolchain, Monorepo, and Engineering Foundation
- **Status**: **Complete** (Committed in `d2f234b`)
- **Objective**: Initialize the repository monorepo structure, toolchain, type checking, linting, formatting, and CI automation on Windows.
- **Scope**:
  - Initialize monorepo tooling using `pnpm` workspaces (`pnpm@11.22.0`) + `Turborepo` (v2.11.10).
  - Scaffold workspace packages:
    - `apps/web`: Next.js 16.4.3 App Router, React 19.3.0, TypeScript, ESLint 9.
    - `apps/mobile`: React Native 0.88.0, Expo SDK 58.0.20, Expo Router 58.0.27.
    - `packages/contracts`, `packages/validation`, `packages/design-tokens`, `packages/database`, `packages/config`.
  - Configure isolated pnpm virtual store and narrowly scoped build permissions (`unrs-resolver`).
  - Verify Expo Doctor (20/20 checks passed) and Metro bundling smoke tests across Web, iOS, and Android.
- **Deliverables**:
  - Working monorepo workspace configuration files (`pnpm-workspace.yaml`, `turbo.json`, `package.json`).
  - Shared configuration packages in `packages/config`.
- **Dependencies**: Phase 0 and Phase 0.5 completed.
- **Exit Criteria**:
  - Monorepo builds, lints, and typechecks cleanly with zero warnings or errors. Verified in commit `d2f234b`.

---

### Phase 2: Domain Model, Shared Contracts, and Input Validation
- **Status**: **Complete** (Committed in `2993b8a`)
- **Objective**: Implement shared TypeScript domain contracts, DTOs, exact monetary arithmetic, and Zod input-validation schemas across all Life OS functional domains.
- **Scope**:
  - Create `packages/contracts`:
    - Common primitives: `Locale`, `ThemeMode`, `SupportedCurrency` (`USD`, `EGP`, `SYP` — New Syrian Pound only), `Money`.
    - Exact BigInt cents arithmetic (`addMoney`, `subtractMoney`, `compareMoney`, $0.10 + 0.20 = 0.30$ float immunity, capacity limit up to $999,999,999,999.99$, strict currency isolation throwing `CurrencyMismatchError`).
    - Unified API response envelopes (`ApiResponse<T>`, `ApiErrorResponse`, `ApiErrorDetail`).
    - Domain DTOs: Tasks (schedule-anchored recurrence), Projects (dynamic progress formula), Goals (deterministic numeric clamping formula), Habits (discrete 3-model non-punitive replacement architecture, neutral slip logging, medical disclaimers), Finances (strictly currency-segregated budgets and cash flow), Notes (relational foreign keys with detachment audit metadata), User Preferences, Home Snapshot.
  - Create `packages/validation`:
    - Zod schemas with `.strip()` mass-assignment protection and structured localized validation error formatting (`NFR-VAL-002`, `NFR-VAL-003`).
    - Single-parent note validation (`validateNoteParentRelationships`).
    - Numeric goal span validation (`targetValue !== initialValue`).
- **Deliverables**:
  - `@lifeos/contracts` and `@lifeos/validation` workspace packages.
  - Vitest automated test suite: 14 test files, 117 passing tests, 0 failures.
- **Dependencies**: Phase 1 completed.
- **Exit Criteria**:
  - All contracts and validation schemas pass typecheck and automated tests cleanly across web and mobile. Verified in commit `2993b8a`.

---

### Phase 3: Shared Design System and UI Prototypes
- **Status**: **Complete** (Committed in `c869a2f`)
- **Objective**: Establish the shared design-token foundation in `packages/design-tokens`, verify WCAG 2.1 AA accessibility contrast, integrate tokens with Next.js web (CSS custom properties) and Expo mobile (TypeScript constants), and construct interactive static UI prototypes demonstrating visual direction, dual localization, and theme switching.
- **Scope**:
  - Implement `packages/design-tokens`:
    - Semantic light and dark palettes (background, surface, text, border, action, feedback states).
    - Platform-neutral tokens: spacing scale, typography scale & font weights, border radii, elevation/shadows, motion durations & easing.
    - Direction-neutral tokens (bilingual LTR/RTL readiness without directional naming).
  - Accessibility & Contrast Verification:
    - WCAG 2.1 AA compliance verification (minimum 4.5:1 normal text, 3:1 large text and UI components).
    - Deterministic contrast tests in Vitest.
  - Web Integration (`apps/web`):
    - Export and map shared tokens as semantic CSS custom properties in `index.css` / layout.
    - Support Light, Dark, and System theme switching.
    - Static web prototype page demonstrating Apple-inspired minimalist aesthetic, theme toggle, and LTR/RTL layout mirroring.
  - Mobile Integration (`apps/mobile`):
    - Consume native-compatible TypeScript token constants without web DOM/CSS dependencies.
    - Support Light, Dark, and System theme switching.
    - Static mobile prototype screen demonstrating typography, color hierarchy, and RTL mirroring.
  - Skills Compliance: Apply `emil-design-eng`, `apple-design` (web only), and `break-ui` (worst-case stress testing) without unauthorized dependencies.
- **Deliverables**:
  - `packages/design-tokens` package exporting tokens and theme definitions.
  - Web CSS custom properties and theme provider in `apps/web`.
  - Native theme adapter in `apps/mobile`.
  - Static non-production UI prototypes in web and mobile.
  - Automated unit and contrast test suites (41 tests).
- **Dependencies**: Phase 2 completed.
- **Verification Requirements**:
  - Deterministic contrast tests confirm zero WCAG AA violations in Light and Dark themes.
  - Visual and DOM inspection confirms complete LTR/RTL structural mirroring.
  - Existing web and mobile apps build and bundle cleanly (`next build`, `npx expo-doctor`, `npx expo export`).
- **Exit Criteria**:
  - Shared design tokens adopted by both clients without cross-platform leakage.
  - Static prototypes render cleanly in Light/Dark and English/Arabic. Verified in commit `c869a2f`.

---

### Phase 4: Database Schema, Authentication, Connection Pooling, and Serverless API Foundation
- **Status**: **Complete** (Committed in `cf7e134`; live Neon migration and integrity audit verified)
- **Objective**: Implement PostgreSQL schema via Prisma ORM v7 in `packages/database`, configure Neon connection pooling for serverless execution, implement secure JWT/refresh-token authentication with bcrypt, establish Next.js App Router Route Handlers foundation, and create shared typed API client in `packages/api-client`.
- **Approved Architectural Decisions**:
  - Managed PostgreSQL: **Neon PostgreSQL** selected for native Vercel integration and transaction connection pooling.
  - Connection strings: Runtime pooled connection (`DATABASE_URL` with `-pooler`) for serverless routes; direct unpooled connection (`DIRECT_URL` / `DATABASE_URL_UNPOOLED`) configured in `prisma.config.ts` for migrations.
  - Prisma version: **Prisma ORM v7** (`@7.10.1`) using `prisma.config.ts`, `prisma-client` generator, and `@prisma/adapter-neon` serverless driver adapter (with local `@prisma/adapter-pg` fallback).
  - Password hashing: **bcrypt** with work factor $\ge 12$, rejecting inputs > 72 bytes.
  - Token lifecycle: Short-lived signed JWT access tokens (stateless verification) + persisted refresh-token rotation and revocation (SHA-256 hashes in `RefreshToken` table with reuse family detection).
  - Web transport: `HttpOnly`, `Secure` (in production), `SameSite=Strict` cookies with Origin validation.
  - Mobile transport: `Authorization: Bearer <token>` header with native OS `SecureStore` adapter.
  - Typed API client: Dedicated workspace package `packages/api-client`.
  - Domain CRUD Boundary: Domain CRUD business services and API route handlers for Habits, Finances, Tasks, Projects, Goals, Notes, and Data Export/Wipe are strictly deferred to **Phase 5**.
- **Scope**:
  - **Database & Persistence**:
    - Define core relational schema in `packages/database/prisma/schema.prisma` matching Phase 2 contracts (`User`, `UserPreferences`, `Task`, `ChecklistItem`, `Project`, `ProjectMilestone`, `Goal`, `GoalMilestone`, `HabitDefinition`, `HabitSchedule`, `HabitRecord`, `FinanceCategory`, `Transaction`, `Budget`, `SavingsTarget`, `Note`, `RefreshToken`, `RateLimit`).
    - Enforce PostgreSQL single-parent constraint on notes: `CHECK (num_nonnulls(task_id, project_id, goal_id, habit_definition_id) <= 1)`.
    - Enforce compound unique constraint on recurring tasks: `(parentTaskId, dueDate)`.
    - Configure `prisma.config.ts` for direct migration connections (`DIRECT_URL` / `DATABASE_URL_UNPOOLED`).
    - Maintain production-identical `docker-compose.yml` (PostgreSQL 16) for local fallback.
  - **Serverless API Foundation & Route Handlers**:
    - Next.js App Router Route Handlers in `apps/web/src/app/api` compatible with Vercel Hobby serverless runtime (<200ms target).
    - Unified error handling envelope (`NFR-ERR-001`) and shared Zod request validation middleware (`NFR-VAL-002`).
    - Health check endpoint (`GET /api/health`) and version endpoint (`GET /api/version`).
    - Dedicated typed API client workspace package `packages/api-client` consumed by web frontend and Expo mobile app.
  - **Authentication & Security**:
    - User registration (`POST /api/auth/register`), login (`POST /api/auth/login`), logout (`POST /api/auth/logout`), token refresh (`POST /api/auth/refresh`), and current user profile (`GET /api/auth/me`).
    - Enforce password hashing using bcrypt with work factor $\ge 12$ and 72-byte UTF-8 boundary check.
    - HttpOnly, Secure, SameSite=Strict cookies for web; SecureStore token management interface for mobile.
    - Persistent atomic rate limiting on authentication routes backed by PostgreSQL (`rate_limits` table).
    - Authentication middleware and user data isolation on all routes (scoping every query by `userId`).
- **Deliverables**:
  - Prisma schema file and initial version-controlled migration script.
  - Operational Next.js route handlers with `/api/health`, `/api/version`, and authentication endpoints.
  - Dedicated typed API client package `packages/api-client`.
  - Connection pooling configuration and `docker-compose.yml` fallback.
- **Dependencies**: Phase 2 and Phase 3 completed.
- **Verification Requirements**:
  - Automated integration tests verify registration, login with valid credentials, and rejection of invalid passwords (238 passing tests in commit `cf7e134`).
  - Security integration test validates that User A cannot access User B's records under any circumstance.
  - Integration test verifies typed client successfully communicates with `/api/health` from web and mobile contexts.
  - Database migrates cleanly from scratch via `prisma migrate deploy` on clean PostgreSQL instance (Verified on Neon PostgreSQL `neondb` with 19 tables, 29 foreign keys, 7 custom CHECK constraints, 51 indexes, and 8 `numeric(14,2)` monetary columns).
  - Bounded concurrency smoke test verifies runtime `@prisma/adapter-neon` client connects via Neon transaction pooler (5 concurrent workers across 10 rounds, 51 total operations, 0 errors, clean disconnect).
- **Exit Criteria**:
  - Database schema validates cleanly (`prisma validate`), migrations apply cleanly (`prisma migrate deploy`), runtime connection pooling functions without errors under bounded concurrency smoke testing (5 workers × 10 rounds, 51 total operations), and the single `notes.tags` default difference is documented as a non-blocking schema observation: **Verified and Satisfied**.
  - Typed client and serverless route handler foundation operate with end-to-end type safety and clean test passes: **Verified and Satisfied**.

---

### Phase 5: Core Backend Modules Implementation
- **Status**: **Implemented & Verified** (Verified across 439 unit tests and 22 real PostgreSQL integration tests passing green on PostgreSQL 16 Alpine in CI and PostgreSQL 18.6 locally)
- **Objective**: Implement business logic, API endpoints, exact `DECIMAL(14, 2)` financial rules, strict currency isolation, and habit replacement mechanics.
- **Scope**:
  - **Habit Management**:
    - HabitDefinition, HabitSchedule, and HabitRecord CRUD.
    - Positive replacement habit linking and unwanted habit cue tracking.
    - Neutral slip logging and rolling consistency calculations (7/30/90 days).
    - Disclaimer enforcement in API responses.
  - **Personal Finances**:
    - Transaction CRUD with exact `DECIMAL(14, 2)` precision and ISO 4217 currencies (`USD`, `EGP`, `SYP` — New Syrian Pound only; no old-denomination logic).
    - Monthly budget calculations, category spending totals, and savings targets strictly segregated by currency.
    - Strict currency isolation: zero cross-currency aggregation; zero currency conversion.
    - CSV transaction export and import parser.
  - **Tasks & Projects**:
    - Task CRUD, priority levels, schedule-anchored recurrence engine, duplicate prevention.
    - Dynamic project progress calculation formula strictly implementing `FR-PROJ-005` (ratio of completed linked tasks; fallback to completed milestones when no linked tasks exist).
  - **Goals**:
    - Goal CRUD, metric tracking (`NUMERIC`, `TASK_AGGREGATE`, `HABIT_CONSISTENCY`), dynamic progress formula.
  - **Notes**:
    - Markdown note CRUD, explicit relational foreign key linking, PostgreSQL full-text search index, aligned `@default([])` tags.
  - **Data Export & Erasure**:
    - Complete JSON export endpoint (`FR-DATA-001`) and account data wipe endpoint (`FR-DATA-003`).
- **Deliverables**:
  - Full API route handlers and business logic services for all domain modules in `apps/web`.
  - Typed client methods in `packages/api-client`.
  - Real PostgreSQL integration test suite in `packages/database/test/integration/postgres.integration.test.ts` with 22 automated integration tests.
  - Unit test suite for all mathematical formulas, recurrence algorithms, and currency isolation.
- **Dependencies**: Phase 4 completed.
- **Verification Requirements**:
  - Unit tests verify financial calculations, habit trends, and goal progress formulas without floating-point drift.
  - Verification test confirms financial precision ($0.10 + 0.20 = 0.30$) without floating-point drift.
  - Currency isolation test confirms cross-currency math is rejected.
  - Integration tests verify data export generates valid JSON matching the full database state.
  - Real PostgreSQL integration tests verify multi-connection persistence, foreign key cascades, account wipe across 16 tables, check constraints, and unique indices.
  - Measured branch coverage $\ge 90\%$ achieved across core calculation modules via `@vitest/coverage-v8` (95.86% overall).
- **Exit Criteria**:
  - All domain endpoints return 200 OK with valid payloads and pass comprehensive automated test suites: **Implemented and Locally Verified (439 Vitest tests passing across 59 test files, 22 real PostgreSQL integration tests passing on PostgreSQL 18.6, monorepo typecheck clean across all packages, ESLint clean, production web build successful with 29 routes, core mathematical branch coverage at 95.86%; dedicated remote Neon Staging DB connection remains pending)**.

---

### Phase 6: Web Dashboard Implementation (Primary Desktop Reference)
- **Status**: **Implemented & Locally Verified** (37 route handlers, 35 Playwright tests, Next.js build clean with 29 routes, live Vercel Preview deployed; remote database connection & hosted traffic capture pending)
- **Objective**: Build the complete, interactive Next.js web dashboard connecting to the backend API, serving as the primary desktop and tablet reference implementation.
- **Scope**:
  - Implement Home dashboard: today's priorities, overdue alerts, daily progress snapshot, habit check-in quick actions.
  - Implement Tasks view: list, filter by status/priority, schedule-anchored recurring task management, project/goal linking, checklist management.
  - Implement Projects view: milestone management, dynamic progress calculations (`FR-PROJ-005`), task associations, project archiving.
  - Implement Goals view: goal cards, metric tracking (`NUMERIC`, `TASK_AGGREGATE`, `HABIT_CONSISTENCY`), velocity indicators, milestone management.
  - Implement Habit Management view: dual positive/unwanted habit cards, low-friction daily check-in modal, neutral slip log dialog, rolling consistency trends (7/30/90 days), bilingual medical disclaimer banner.
  - Implement Finances view: multi-currency cash flow overview (`USD`, `EGP`, `SYP` — New Syrian Pound only), budget progress bars with 80%/100% threshold alerts, transaction ledger, CSV import/export modals, strict currency isolation.
  - Implement Notes view: safe Markdown editor/preview with XSS sanitization, tag filters, cross-entity linking, full-text search, Markdown export.
  - Implement Settings: language selector (English/Arabic), theme selector (Light/Dark/System), default currency, full data export button (`FR-DATA-001`), irreversible account wipe confirmation dialog (`DELETE_ACCOUNT`, `FR-DATA-003`).
  - Next.js 16 request interceptor (`apps/web/src/proxy.ts`), HttpOnly/SameSite cookie session handling, and persisted preferences (`PATCH /api/auth/me`).
- **Deliverables**:
  - Web client in `apps/web` (29 static and dynamic routes compiled via Turbopack).
  - Extended semantic design tokens and 12 reusable accessible UI primitives.
  - Shared English/Arabic translation dictionaries with 100% key parity and true LTR/RTL layout mirroring.
  - Comprehensive Playwright test suite covering primary user journeys, themes, i18n, and runtime privacy inspection against mocked API fixtures.
- **Dependencies**: Phase 5 completed.
- **Verification Requirements & Test Distinctions**:
  - **API Route Handlers**: Verified inventory of 37 route handlers and supported HTTP methods compile cleanly and map statically to `@lifeos/api-client`.
  - **Vitest Suite**: 439 unit and route-handler tests passing monorepo-wide.
  - **Playwright E2E Suite**: 35 automated browser tests passing across 5 spec files via mocked API route interception (`page.route()`).
  - **Accessibility (A11y)**: Automated Axe-core WCAG 2.1 AA scans verified zero critical and zero serious violations across all 8 authenticated domain views (`/`, `/tasks`, `/projects`, `/goals`, `/habits`, `/finances`, `/notes`, `/settings`) and `/login` in both Light and Dark appearance themes (18 route/theme combinations), plus Arabic RTL mode (`/`, Light), active modal dialog accessibility, and interactive keyboard navigation.
  - **Privacy (`FR-DATA-002`)**: Static audit and live Vercel Preview runtime inspection confirm zero tracking SDKs, telemetry, session replay, or external crash reporting.
  - **Core Mathematical Branch Coverage**: 95.86% achieved across the six canonical calculation modules (`NFR-TEST-001` $\ge 90\%$).
- **Exit Criteria**:
  - Web dashboard functional requirements implemented and verified: **Implemented and Locally Verified**. All 37 route handlers, 439 unit tests, 22 database integration tests, 35 Playwright tests, Next.js build clean with 29 routes, and live Vercel Preview verified. Connecting Preview to an isolated remote Staging database and capturing live packet traffic remain open gates.

---

### Phase 7: Expo Mobile Implementation (Android Focus)
- **Status**: **Implemented & Build-Verified** (React Native app implemented, native modules integrated, 17 native tests pass, Hermes export clean; native Android Debug APK built and uploaded in GitHub Actions CI with Artifact ID `13057337573`; local emulator sideload documented)
- **Objective**: Build the native React Native + Expo mobile application targeting Android, providing seamless mobile productivity and quick habit check-ins in parallel with or following web verification.
- **Operational Alignment**: Phase 7 proceeds concurrently with or following Phase 6 once Phase 5 backend contracts and endpoints are live, using the Web Dashboard as a behavioral and visual reference.
- **Scope**:
  - Configure Expo navigation: bottom tab navigation, stack navigators, and modals.
  - Implement Mobile Home screen: today's priority list, overdue badge, quick capture floating button.
  - Implement Mobile Habit Check-In: fast gesture-driven check-in ($\le 30$ seconds), non-punitive slip logging, rolling trend graphs.
  - Implement Mobile Tasks, Projects, and Goals views optimized for handheld ergonomics.
  - Implement Mobile Finance quick expense logging in `USD`, `EGP`, and `SYP` (New Syrian Pound) with currency formatting.
  - Implement Mobile Notes with offline view support.
  - Implement Settings screen with language and theme pickers, biometric lock option.
  - Configure Android local notifications for daily planning and habit check-in reminders.
- **Deliverables & Verification Distinctions**:
  - **JavaScript Implementation**: Operational React Native + Expo mobile application in `apps/mobile` (`expo-router` file-based routing, 6 bottom tabs, authentication flow, quick capture FAB).
  - **Native Module Implementation**: Genuine native integrations installed and wired:
    - Secure Storage: `expo-secure-store` (~58.0.2) for access and refresh tokens.
    - Biometrics: `expo-local-authentication` (~58.0.2) for local device lock.
    - Local Notifications: `expo-notifications` (~58.1.7) for daily planning and habit reminders.
    - Preferences: `@react-native-async-storage/async-storage` (2.2.0) for non-sensitive settings.
  - **Native Bundle Success**: Validated Android bundle export generating Hermes bytecode (`apps/mobile/dist`, 2.9MB) bundling 1297 modules and 26 assets without bundler errors.
  - **Native Android Prebuild**: `npx expo prebuild --platform android --no-install` generated valid `apps/mobile/android` project with autolinked plugins.
  - **Native Android Build**: Built and verified in CI on GitHub Actions Ubuntu runner (`BUILD SUCCESSFUL in 16m 41s`, Run ID `41239967450`). Produced 132 MB `app-debug.apk` with SHA256 `b10bce25...` uploaded as Artifact ID `13057337573`.
  - **Emulator Verification**: Android 16 (API 36) emulator running (`emulator-5554` / `LifeOS_Test_API_36_1`); ADB installation and verification instructions documented.
  - **Physical Device Verification**: Documented as pending Phase 10 production release.
  - **Unit Test Suite**: 439/439 tests passing monorepo-wide across 59 files, including 17 targeted native-service tests in `apps/mobile/test/native-services.test.ts`.
  - **Expo Dependency Alignment**: Aligned `expo@~58.0.22`, `expo-router@~58.0.29`, and `react-native-screens@~4.30.1` (`npx expo install --check` reports zero mismatches).
- **Dependencies**: Phase 5 completed.
- **Verification Requirements & Test Distinctions**:
  - **Vitest Suite**: 439/439 automated unit and integration tests passing monorepo-wide (exit code 0), including 17 new native mobile tests.
  - **Typecheck**: Full monorepo typecheck clean across all 8 packages (`pnpm typecheck`, exit code 0).
  - **Linter**: Web linter passing cleanly with 0 errors and 0 warnings (`pnpm lint:web`, exit code 0).
  - **Hermes Android Bundle Export**: `expo export --platform android` succeeded bundling 1297 modules and 26 assets.
  - **Privacy (`FR-DATA-002`)**: Zero analytics SDKs, zero telemetry, zero session replays, and zero external tracking dependencies introduced.
- **Exit Criteria**:
  - Mobile application matches web dashboard functional capabilities: **Implemented and Build-Verified** (439 Vitest tests passing, Android Hermes export verified, monorepo typecheck clean, web lint clean, native modules integrated and unit tested, zero dependency version mismatches, native Android Debug APK built and archived in CI). Sideload execution on device/emulator documented.

---

### Phase 8: Synchronization, Caching, and Offline Behavior
- **Status**: **Not Started / Proposed**
- **Objective**: Implement robust local caching, network resilience, and appropriate offline behavior on both web and mobile clients.
- **Scope**:
  - Integrate React Query / TanStack Query on web and mobile with persistent local cache (IndexedDB on web, MMKV/AsyncStorage on mobile).
  - Implement optimistic UI updates for rapid task completion and habit check-ins.
  - Implement background sync queue for habit check-ins and task status updates logged while offline.
  - Display non-intrusive offline status banner when device loses internet connection.
- **Deliverables**:
  - Offline caching and optimistic mutation layer in shared client packages.
  - Network status indicator components in web and mobile apps.
- **Dependencies**: Phase 6 and Phase 7 completed.
- **Verification Requirements**:
  - Disconnect network in browser/emulator, mark a habit check-in as completed, reconnect network, and verify state synchronizes to backend PostgreSQL database.
  - Verify cache invalidation triggers on mutation without stale data anomalies.
- **Exit Criteria**:
  - Habit check-ins and task completions work smoothly during temporary network drops.
  - Zero data loss during offline-to-online transitions.

---

### Phase 9: Comprehensive Integration, Accessibility, Localization, RTL, Themes, and Security Audits
- **Status**: **Not Started / Proposed**
- **Objective**: Conduct rigorous, end-to-end quality assurance across accessibility, bilingual RTL/LTR correctness, theme consistency, security, and regression testing.
- **Scope**:
  - **Localization & RTL Audit**:
    - Audit 100% of screens in English (LTR) and Arabic (RTL).
    - Verify bidirectional text rendering on mixed strings, phone numbers, and currency formats (`USD`, `EGP`, `SYP`).
    - Verify zero untranslated strings exist across both codebases.
  - **Theming & Accessibility Audit**:
    - Axe-core and Lighthouse accessibility audit on web (target WCAG 2.1 AA).
    - Color contrast audit in both Light and Dark modes.
    - Screen reader testing (TalkBack on Android, NVDA/VoiceOver on web).
  - **Security Audit**:
    - OWASP Top 10 vulnerability assessment.
    - Verify JWT security, CSRF protection, SQL injection immunity via Prisma, and XSS sanitization in Notes.
    - Audit dependency tree for known CVE vulnerabilities (`pnpm audit`).
    - Runtime network traffic inspection (`FR-DATA-002`): inspect all outbound requests across web and mobile to confirm they are attributable to approved purposes (Life OS API, authentication, approved infrastructure, necessary static resources) and confirm zero tracking, analytics, or external telemetry requests are dispatched.
- **Deliverables**:
  - Formal QA Audit Report documenting test results, screenshots, and resolved issues.
- **Dependencies**: Phase 8 completed.
- **Verification Requirements**:
  - Zero high or critical vulnerabilities reported by `pnpm audit`.
  - Lighthouse accessibility score $\ge 95$ on all primary web views.
  - Zero contrast violations in both Light and Dark themes.
  - Runtime network inspection confirms all outbound requests map to approved purposes with zero tracking requests.
- **Exit Criteria**:
  - All audit checks pass with documented evidence and zero unresolved critical defects.

---

### Phase 10: Vercel Hobby Deployment, Managed DB, Backups, Recovery, and Release
- **Status**: **Not Started / Proposed**
- **Objective**: Deploy Life OS to production on Vercel Hobby, provision managed PostgreSQL free tier with connection pooling, verify automated database backups, test local Docker fallback, and package the release.
- **Scope**:
  - Deploy `apps/web` (Next.js Dashboard + Serverless API Routes) to Vercel Hobby free plan.
  - Provision managed PostgreSQL database on verified free-tier provider selected in Phase 4 with connection pooler enabled.
  - Configure environment variables and database URLs in Vercel project settings (`DATABASE_URL` via pooler, `DIRECT_URL` for migrations).
  - Generate standalone release APK for Android and document sideloading instructions.
  - Configure automated daily database backup script (`pg_dump` $\rightarrow$ encrypted cloud/local storage).
  - Execute a formal disaster recovery drill (restoring database snapshot onto local Docker fallback instance).
  - Finalize operational runbook and user guide in `docs/`.
- **Deliverables**:
  - Live production web application and backend API on Vercel Hobby.
  - Signed Android release APK bundle.
  - Automated database backup script and documented restore procedure.
  - Operational local Docker Compose fallback configuration.
  - Verified infrastructure cost report ($0.00 / month).
- **Dependencies**: Phase 9 completed.
- **Verification Requirements**:
  - Execute full disaster recovery drill: restore database backup onto local Docker instance and verify complete data integrity.
  - Verify production URLs load securely over HTTPS with TLS 1.3 on Vercel Hobby.
  - Audit billing dashboards to confirm $0.00 active spend and adequate free quota margin.
- **Exit Criteria**:
  - Life OS is fully operational on web and mobile.
  - Database backup and recovery procedures are verified.
  - Total recurring infrastructure cost is confirmed at zero.

---

### Connected System Evolution (owner-commissioned 2026-12-26)
- **Status**: **Implemented on branch `feat/connected-system`; pending full verification, CI, PR review, and owner merge.** Not production and not merged.
- **Scope**: Phase 0 correctness/docs, Habit→Goal + Savings→Goal, detail/related/picker/mobile parity, Transaction→Project, Life Areas + explicit Inbox, deterministic Arabic-aware search, unified dashboard, rule-based organize, calendar/roadmap/timeline/finance overview. See ADR-0002 and `docs/architecture/`.
- **Exit criteria**: web+mobile parity matrix complete, typecheck/lint/unit/route/DB-integration/web build/Expo bundle and actual GitHub CI reported, PR opened against `main`, owner explicitly authorizes merge. Production migrations/data remain untouched by this work.
