# Life OS — Phased Implementation Roadmap (docs/PHASES/ROADMAP.md)

> **Important Operational Notice**:  
> Implementation of Life OS proceeds strictly in sequential, incremental phases.  
> **No phase has been completed yet.** Phase 0 is currently in progress (pending formal review).  
> Advancing to any subsequent phase requires that all prerequisites, verification tests, and explicit exit criteria of preceding phases have been fully satisfied, executed, and documented.

---

## 1. Roadmap Overview and Phase Hierarchy

```mermaid
graph TD
    P0["Phase 0: Requirements & Documentation (Current / In Review)"] --> P1["Phase 1: Repository, Toolchain & Monorepo Foundation"]
    P1 --> P2["Phase 2: Design System, Agent Skills Evaluation & UI Prototypes"]
    P2 --> P3["Phase 3: API Contracts & Next.js Serverless Route Handlers"]
    P3 --> P4["Phase 4: Database Schema (Prisma), Auth & Connection Pooling"]
    P4 --> P5["Phase 5: Core Backend Modules (DECIMAL Precision, Multi-Currency, Habits)"]
    P5 --> P6["Phase 6: Web Dashboard Implementation (Primary Desktop Reference)"]
    P5 -.->|Parallel Track after P5| P7["Phase 7: Expo Mobile Implementation (Android Focus)"]
    P6 --> P8["Phase 8: Synchronization, Caching & Offline Behavior"]
    P7 --> P8
    P8 --> P9["Phase 9: Comprehensive Integration, A11y, RTL, Theming & Security Audits"]
    P9 --> P10["Phase 10: Vercel Hobby Deployment, Managed DB, Backups & Release"]

    classDef current fill:#fff3e0,stroke:#e65100,stroke-width:3px;
    classDef pending fill:#f5f5f5,stroke:#9e9e9e,stroke-width:2px;
    class P0 current;
    class P1,P2,P3,P4,P5,P6,P7,P8,P9,P10 pending;
```

---

## 2. Phase Breakdown

---

### Phase 0: Requirements and Documentation
- **Status**: **In Progress / Ready for Review**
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
- **Verification Requirements**:
  - Full document inspection for internal consistency and absence of contradictions.
  - Verification that all functional domains (Home, Tasks, Projects, Goals, Habits, Finances, Notes, Settings) are thoroughly specified.
  - Confirmation that zero application code, build dependencies, or framework projects were introduced.
- **Exit Criteria**:
  - All 7 core documentation files exist and pass verification review.
  - The human owner formally approves Phase 0 documentation.

---

### Phase 1: Repository, Toolchain, Monorepo, and Engineering Foundation
- **Status**: **Not Started / Proposed**
- **Objective**: Initialize the repository monorepo structure, toolchain, type checking, linting, formatting, and CI automation on Windows.
- **Scope**:
  - Initialize monorepo tooling using `pnpm` workspaces + `Turborepo`.
  - Establish directory structure:
    - `apps/web`: Next.js App Router (frontend pages and `/api/*` route handler scaffolding).
    - `apps/mobile`: React Native + Expo Managed Workflow.
    - `packages/contracts`: Shared TypeScript DTOs and API interfaces.
    - `packages/validation`: Shared Zod validation schemas.
    - `packages/design-tokens`: Shared color, typography, and spacing tokens.
    - `packages/database`: Prisma schema and client workspace package.
    - `packages/config`: Shared ESLint, Prettier, and TypeScript configurations.
  - Configure shared TypeScript configurations (`tsconfig.base.json`).
  - Configure shared ESLint, Prettier, and lint-staged git hooks.
  - Configure GitHub Actions CI workflow for automated linting and type-checking on pull requests.
- **Deliverables**:
  - Working monorepo workspace configuration files (`pnpm-workspace.yaml`, `turbo.json`, `package.json`).
  - Shared configuration packages in `packages/config`.
  - Baseline GitHub Actions CI pipeline (`.github/workflows/ci.yml`).
- **Dependencies**: Phase 0 approved.
- **Verification Requirements**:
  - Run `pnpm install` without errors on Windows.
  - Run `pnpm lint` and `pnpm typecheck` successfully across all packages.
  - Verify CI workflow executes and passes in GitHub Actions.
- **Exit Criteria**:
  - Monorepo builds, lints, and typechecks cleanly with zero warnings or errors.
  - Pre-commit hooks enforce formatting and type checking.

---

### Phase 2: Design System, Agent Skills Evaluation, and Web/Mobile UI Prototypes
- **Status**: **Not Started / Proposed**
- **Objective**: Establish the shared design token system, evaluate Emil Kowalski agent skills for design heuristics, and construct interactive static UI prototypes for web and mobile.
- **Scope**:
  - Inspect [Emil Kowalski's skills repository](https://github.com/emilkowalski/skills) for animation, gesture, and micro-interaction guidance; verify compatibility with Antigravity and licenses.
  - Create `packages/design-tokens` defining semantic light and dark palettes, typography scales, spacing, border radii, and elevation tokens.
  - Build static web UI prototype in `apps/web` demonstrating:
    - Apple-inspired minimalist aesthetic.
    - Day-one Light and Dark theme toggle.
    - Day-one English (LTR) and Arabic (RTL) structural layout mirroring.
    - Multi-currency display formatting for `USD`, `EGP`, and `SYP`.
  - Build static mobile UI prototype in `apps/mobile` (Expo Android) demonstrating:
    - Native navigation patterns, bottom tab bar, quick check-in modal.
    - Arabic RTL layout mirroring and theme switching.
- **Deliverables**:
  - Documented evaluation of agent design skills in `docs/ADR/` or `docs/DEVELOPMENT_LOG.md`.
  - `packages/design-tokens` package exporting CSS variables and TypeScript constants.
  - Working static UI prototypes in `apps/web` and `apps/mobile`.
- **Dependencies**: Phase 1 completed.
- **Verification Requirements**:
  - Axe-core accessibility scan confirms zero contrast violations in Light and Dark themes (WCAG AA).
  - Visual inspection confirms complete RTL mirroring (sidebars, forms, directional icons) in Arabic mode on both web and mobile.
  - Test verifying zero hard-coded text literals; all mock strings utilize translation dictionaries.
- **Exit Criteria**:
  - Both web and mobile prototypes render cleanly in Light/Dark and English/Arabic.
  - Shared design tokens are adopted by both clients.

---

### Phase 3: API Contracts, Serverless Route Handlers, and Client-Server Integration
- **Status**: **Not Started / Proposed**
- **Objective**: Implement shared API contracts, Next.js serverless route handlers in `apps/web/src/app/api`, and establish end-to-end typed client-server communication.
- **Scope**:
  - Create `packages/contracts` defining TypeScript request/response interfaces, route constants, and unified error envelopes.
  - Create `packages/validation` exporting Zod schemas for all request payloads.
  - Implement Next.js App Router Route Handlers in `apps/web/src/app/api` compatible with Vercel Hobby serverless runtime.
  - Implement shared typed API client consumed by both web frontend and Expo mobile app.
  - Implement server health check endpoint (`GET /api/health`).
- **Deliverables**:
  - `packages/contracts` and `packages/validation` packages.
  - Operational Next.js route handlers with health and version endpoints.
  - Typed client fetch abstraction in web and mobile apps.
- **Dependencies**: Phase 2 completed.
- **Verification Requirements**:
  - Unit tests verify all Zod schemas reject invalid payloads and strip unexpected fields.
  - Integration test verifies typed client successfully communicates with `/api/health` from both web and mobile environments.
  - Verification that standard route handlers execute within the $<200$ms non-guaranteed engineering target under local testing.
- **Exit Criteria**:
  - Web and mobile clients can reliably invoke backend endpoints with full TypeScript type safety.
  - Shared validation is enforced across client and server.

---

### Phase 4: Database Schema, Authentication, Connection Pooling, and Security Foundation
- **Status**: **Not Started / Proposed**
- **Objective**: Implement PostgreSQL schema via Prisma in `packages/database`, configure connection pooling for serverless execution, and implement secure authentication.
- **Scope**:
  - Define core relational schema in `packages/database/prisma/schema.prisma`:
    - Users and Sessions.
    - Tasks with schedule-anchored recurrence fields and compound unique index `(parentTaskId, dueDate)`.
    - Projects and Milestones.
    - Goals with metric types (`NUMERIC`, `TASK_AGGREGATE`, `HABIT_CONSISTENCY`).
    - HabitDefinition, HabitSchedule, and HabitRecord.
    - Financial Transactions, Budgets, and Savings Targets using `DECIMAL(14, 2)` and Currency enum (`USD`, `EGP`, `SYP` — New Syrian Pound only).
    - Notes with explicit foreign keys (`taskId`, `projectId`, `goalId`, `habitDefinitionId` with `ON DELETE SET NULL`) preserving historical context.
  - Evaluate managed PostgreSQL provider candidates against portability and connection pooling requirements, and select provider based on empirical free-tier verification.
  - Configure connection pooler URL (for serverless runtime) and direct connection URL (for migrations).
  - Create production-identical `docker-compose.yml` for local PostgreSQL fallback.
  - Implement user registration, login, logout, and token refresh endpoints.
  - Enforce password hashing using Argon2id (or bcrypt $\ge 12$).
  - Configure HttpOnly, Secure, SameSite cookies for web; SecureStore token management for mobile.
  - Implement authentication middleware and user data isolation on all routes (scoping every query by `userId`).
- **Deliverables**:
  - Prisma schema file and initial version-controlled migration script.
  - Connection pooling configuration for Vercel serverless deployment.
  - `docker-compose.yml` local database fallback.
  - Authentication handlers and isolation middleware.
- **Dependencies**: Phase 3 completed.
- **Verification Requirements**:
  - Automated integration tests verify registration, login with valid credentials, and rejection of invalid passwords.
  - Security integration test validates that User A cannot access User B's records under any circumstance.
  - Database migrates cleanly from scratch via `prisma migrate deploy` on local Docker instance.
- **Exit Criteria**:
  - Database migrates cleanly and connection pooling functions without exhausting connections.
  - End-to-end authentication works seamlessly on both web and mobile clients.

---

### Phase 5: Core Backend Modules Implementation
- **Status**: **Not Started / Proposed**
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
    - Dynamic project progress calculation formula.
  - **Goals**:
    - Goal CRUD, metric tracking (`NUMERIC`, `TASK_AGGREGATE`, `HABIT_CONSISTENCY`), dynamic progress formula.
  - **Notes**:
    - Markdown note CRUD, explicit relational foreign key linking, PostgreSQL full-text search index.
  - **Data Export & Erasure**:
    - Complete JSON export endpoint and account data wipe endpoint.
- **Deliverables**:
  - Full API route handlers and business logic services for all domain modules.
  - Unit test suite for all mathematical formulas, recurrence algorithms, and currency isolation.
  - Integration test suite covering all API endpoints.
- **Dependencies**: Phase 4 completed.
- **Verification Requirements**:
  - Unit tests achieve $\ge 90\%$ branch coverage on financial calculations, habit trends, and goal progress formulas.
  - Verification test confirms financial precision ($0.10 + 0.20 = 0.30$) without floating-point drift.
  - Currency isolation test confirms cross-currency math is rejected.
  - Integration tests verify data export generates valid JSON matching the full database state.
- **Exit Criteria**:
  - All domain endpoints return 200 OK with valid payloads and pass comprehensive automated test suites.

---

### Phase 6: Web Dashboard Implementation (Primary Desktop Reference)
- **Status**: **Not Started / Proposed**
- **Objective**: Build the complete, interactive Next.js web dashboard connecting to the backend API, serving as the primary desktop and tablet reference implementation.
- **Scope**:
  - Implement Home dashboard: today's priorities, overdue alerts, daily progress bar, habit check-in strip.
  - Implement Tasks view: list, filter by status/priority, recurring task management, project grouping.
  - Implement Projects view: milestone tracker, progress bars, task associations, project archiving.
  - Implement Goals view: goal cards, progress dials, linked project lists.
  - Implement Habit Management view: dual positive/unwanted habit cards, low-friction daily check-in modal, neutral slip log dialog, rolling consistency charts.
  - Implement Finances view: multi-currency cash flow overview (`USD`, `EGP`, `SYP` — New Syrian Pound), budget progress bars, transaction ledger, CSV import modal.
  - Implement Notes view: Markdown editor, tag filters, cross-entity linking, full-text search.
  - Implement Settings: language selector (English/Arabic), theme selector (Light/Dark/System), data export button.
- **Deliverables**:
  - Production-ready web client in `apps/web`.
  - Comprehensive Playwright E2E test suite covering primary user journeys.
- **Dependencies**: Phase 5 completed.
- **Verification Requirements**:
  - Playwright E2E tests validate completing tasks, logging habit check-ins, creating transactions in `USD`/`EGP`/`SYP`, and switching themes/languages.
  - Keyboard accessibility audit confirms full tab navigation across all screens.
  - Visual verification confirms complete RTL layout mirroring in Arabic mode.
- **Exit Criteria**:
  - All web dashboard functional requirements (`FR-HOME`, `FR-TASK`, `FR-PROJ`, `FR-GOAL`, `FR-HABIT`, `FR-FIN`, `FR-NOTE`, `FR-I18N`, `FR-THEME`, `FR-DATA`) pass verification.
  - Web dashboard serves as the verified reference implementation for mobile parity.

---

### Phase 7: Expo Mobile Implementation (Android Focus)
- **Status**: **Not Started / Proposed**
- **Objective**: Build the native React Native + Expo mobile application targeting Android, providing seamless mobile productivity and quick habit check-ins in parallel with or following web verification.
- **Operational Alignment**: Phase 7 can proceed concurrently with Phase 6 once Phase 5 backend contracts and endpoints are live, using the Web Dashboard as a behavioral and visual reference.
- **Scope**:
  - Configure Expo navigation: bottom tab navigation, stack navigators, and modals.
  - Implement Mobile Home screen: today's priority list, overdue badge, quick capture floating button.
  - Implement Mobile Habit Check-In: fast gesture-driven check-in ($\le 30$ seconds), non-punitive slip logging, rolling trend graphs.
  - Implement Mobile Tasks, Projects, and Goals views optimized for handheld ergonomics.
  - Implement Mobile Finance quick expense logging in `USD`, `EGP`, and `SYP` (New Syrian Pound) with currency formatting.
  - Implement Mobile Notes with offline view support.
  - Implement Settings screen with language and theme pickers, biometric lock option.
  - Configure Android push notifications for daily planning and habit check-in reminders.
- **Deliverables**:
  - Operational React Native + Expo mobile application in `apps/mobile`.
  - Android APK build (debug and standalone release bundle).
- **Dependencies**: Phase 5 completed.
- **Verification Requirements**:
  - Run app on Android emulator and physical Android test device via Expo Go / APK.
  - Test verifying habit check-in takes $<30$ seconds with minimal taps.
  - Verify Arabic RTL layout mirroring on Android device with `I18nManager.isRTL`.
- **Exit Criteria**:
  - Mobile application matches web dashboard functional capabilities.
  - APK builds cleanly without errors on Windows development host.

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
- **Deliverables**:
  - Formal QA Audit Report documenting test results, screenshots, and resolved issues.
- **Dependencies**: Phase 8 completed.
- **Verification Requirements**:
  - Zero high or critical vulnerabilities reported by `pnpm audit`.
  - Lighthouse accessibility score $\ge 95$ on all primary web views.
  - Zero contrast violations in both Light and Dark themes.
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
