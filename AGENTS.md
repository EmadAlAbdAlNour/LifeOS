# Life OS — Agent Guidelines and Development Rules (AGENTS.md)

This document establishes the mandatory operational guardrails, development rules, architectural boundaries, and coding standards for any AI agent or human contributor working in the **Life OS** repository.

---

## 1. Core Operating Principles

1. **Read Before Writing**: Always read the relevant specifications, architectural decision records, and module documentation before proposing or implementing changes.
2. **Implementation Verification**: Never treat the presence of documentation, schemas, or tests as evidence that a requirement has been implemented. Always inspect the active codebase directly.
3. **No Unilateral Scope Changes**: Strictly adhere to the approved architecture, requirements, and functional scope. Never introduce unapproved features or alter architectural decisions without an explicit scope revision.
4. **Phase Gating**: Development proceeds strictly through defined phases. Never begin work on a phase or claim it is complete until all dependencies and exit criteria of preceding phases are verified and approved.

---

## 2. Persistent Architectural and Technical Rules

### 2.1 AI Only Inside Smart Capture (ADR-0002)
- **Rule**: AI is permitted ONLY inside Smart Capture (deterministic parser first, AI fallback for interpretation, user-confirmed creation). Everywhere else — insights, planning, recommendations, scheduling, relationship discovery, search, dashboards, organization — AI/LLM calls, embeddings, and external AI services are prohibited. Do not expand Smart Capture's prompt scope or send it additional user data for new features; relationship/area pickers are deterministic UI.
- **Rationale**: Life OS is a private, deterministic personal management system. All calculations, progress metrics, and scheduling outside Smart Capture use explicit, deterministic algorithms.

### 2.2 Client-to-Database Isolation
- **Prohibition**: Web clients, mobile applications, or any client-side scripts must **NEVER** connect directly to the PostgreSQL database.
- **Rule**: All database interactions must occur exclusively through the authenticated, server-side backend API (Next.js Route Handlers). Database connection strings and credentials must never exist in client-side bundles or environment configurations.

### 2.3 Strict Security and Credential Management
- **Prohibition**: Never commit secrets, private keys, database passwords, JWT secrets, or unencrypted `.env` files to the repository.
- **Rule**: Use `.env.example` templates with sanitized dummy values. All input data arriving at the API must pass strict server-side validation using shared validation schemas before being processed or persisted.

### 2.4 Database Schema Integrity and Migrations
- **Rule**: All database changes must be executed through version-controlled **Prisma migrations**.
- **Prohibition**: Direct manual modification of database tables, column types, or constraints without corresponding Prisma migration files is strictly prohibited.
- **Data Protection**: Destructive migrations (dropping tables, columns, or altering data types with potential data loss) require documented justification and a rollback plan.

### 2.5 Single Source of Truth for Contracts and Validation
- **Rule**: API request/response contracts and data validation rules must be defined in shared packages (`packages/contracts` and `packages/validation`).
- **Rule**: Client applications (web and mobile) and backend services must consume these shared schemas. Never duplicate validation logic across clients.

### 2.6 Target Hosting Environment: Vercel Hobby & Managed PostgreSQL
- **Hosting Target**: The web application and backend API are co-located in `apps/web` and deployed to the **Vercel Hobby** free plan.
- **Serverless Constraints & Performance Targets**: All API route handlers must operate within Vercel Hobby execution limits (configurable up to a 300-second ceiling under Vercel Fluid Compute per official documentation, October 2026). Standard API operations must be engineered toward a non-guaranteed target of sub-200ms response times.
- **Database Portability & Connection Pooling**: PostgreSQL is hosted on a separate managed provider with mandatory connection pooling (e.g., transaction pooler) and a direct connection URL for migrations. The provider must be evaluated for PostgreSQL/Prisma compatibility, connection limits, and free-tier quotas before selection. Never assume Vercel provides a built-in unlimited database.
- **No Eternal Free Guarantee & Fallback**: Free tiers can change or be discontinued. A production-identical local Docker Compose PostgreSQL configuration must always be maintained as an operational fallback.

---

### 2.7 Hermes Intl on Android: no PluralRules, and no Intl at import time
- **Constraint**: The Hermes build shipped in the Android release APK implements `Intl.Collator`, `Intl.NumberFormat` and `Intl.DateTimeFormat`. It does **not** implement `Intl.PluralRules`; that name appears nowhere in `libhermesvm.so` on either ABI, nor in `classes.dex`, while the other three are registered.
- **Symptom to search for**: the app closes the instant it opens. No splash, no screen, no error dialog, nothing from the app's own crash guard, and a `try`/`catch` around the entry never fires. If a build dies that way on Android, look for an `Intl.*` construction in a module body before anything else.
- **Prohibition**: Never construct an `Intl.*` object at module scope. Constructing `Intl.PluralRules` at import time killed the process before React could draw: the failure happens below JavaScript, on the platform side of Hermes's Intl bridge, so no `try`/`catch` and no error boundary ever sees it, and the APK exits with no screen, no error and nothing the user can report.
- **Rule**: Plural categories come from `apps/mobile/src/lib/plural.ts`, which holds the CLDR cardinal rules for English and Arabic in plain JavaScript. Use that instead of `Intl.PluralRules`. Any other `Intl` call belongs inside a function, never in a module body.
- **Incident**: 2026-12-16. Every release from b97 to b101 died on launch for this reason, with six native startup calls and every third-party module measured innocent first; b102 (commit 956b692) fixed it.

## 3. Localization and Theming Rules (From First Usable Release)

### 3.1 Dual Localization (English and Arabic)
- **Mandatory Support**: English (`en`) and Arabic (`ar`) interface support is mandatory from the very first usable release across both web and mobile clients.
- **No Hard-Coded Strings**: Every user-facing string (labels, button text, dialogs, validation messages, empty states, notifications, accessibility labels) must use the localization key dictionary (`t('key')`).
- **Layout Direction (LTR / RTL)**:
  - English must render with correct Left-to-Right (LTR) layout.
  - Arabic must render with correct Right-to-Left (RTL) layout.
  - Layout mirroring applies to structural containers, navigation drawers, form alignments, and icons conveying direction (e.g., back/forward chevrons).
  - Bidirectional text (e.g., mixed English and Arabic words, codes, URLs, telephone numbers) must be handled properly using Unicode Bidi isolation (`<bdi>` or platform equivalents).
  - Dates, calendars, and numeric formats must follow locale-aware formatting rules.

### 3.2 Dual Appearance (Light and Dark Themes)
- **Mandatory Support**: Light and Dark appearance modes are mandatory from the first usable release across both web and mobile clients.
- **Tokenized Styling**: All colors, surface elevations, borders, and contrast ratios must reference semantic design tokens (`packages/design-tokens`). Never hard-code hexadecimal or RGB color literals in components.
- **Accessibility & Contrast**: Both light and dark palettes must strictly satisfy WCAG 2.1 Level AA contrast ratios (minimum 4.5:1 for normal text, 3:1 for large text and UI components).
- **System Preference**: Support user-selected Light, Dark, and optional System theme preferences, persisting choices across sessions.

### 3.3 UI Craft and Motion Skills
- **Installed Skills**: Workspace UI and motion skills are maintained in `.agents/skills/` (see `docs/UI_SKILLS.md` for full documentation and matrix).
- **Web vs. Mobile Builders and Platform Boundaries**:
  - `animate` (`.agents/skills/animate`) is strictly for web implementation (Next.js DOM, CSS, WAAPI).
  - `animate-expo` (`.agents/skills/animate-expo`) is strictly for Expo / React Native mobile implementation using compatible native APIs and Expo-supported libraries (Reanimated worklets, Gesture Handler, Expo Router, expo-haptics). Never use browser DOM APIs in mobile code or React Native APIs in web code.
  - `apple-design` (`.agents/skills/apple-design`) contains web-oriented implementation guidance; its general fluid interface principles may inform mobile design decisions, but its web-specific implementation examples (DOM/CSS) must **NOT** be copied into React Native.
  - Mobile implementations must exclusively use compatible native APIs and Expo-supported libraries.
- **Dependency Guardrail**: A skill suggesting a third-party dependency does not authorize automatic installation. Before adding any animation or UI dependency, verify that the feature genuinely requires it, check compatibility with the project's chosen Expo SDK and Next.js versions, and explain the trade-off. Never install application dependencies during documentation phases.
- **Motion Restraint & Budgets**: High-frequency actions (100+/day, e.g., command palettes, keyboard shortcuts, tab switching) must never animate. Standard UI transitions must stay sub-300ms with custom `ease-out` curves, composite-only properties (`transform`, `opacity`), and full `prefers-reduced-motion` support.
- **Verification and Testing**: UI diffs must satisfy the craft standards in `emil-design-eng` and pass `review-animations`. Components must be stress-tested with `break-ui` for Arabic RTL text, empty states, and decimal currency precision.

---

## 4. Habit Architecture Rules

### 4.1 Non-Punitive Habit Replacement Model
- **Core Feature**: Habit management is a fundamental core feature of Life OS, not an optional future add-on.
- **Habit Formation Philosophy**: The system pairs the reduction or cessation of unwanted habits with the adoption of practical, positive replacement behaviors.
- **No Shame or Punitive Streaks**:
  - Never implement punitive streak resets (e.g., resetting progress to "Day 0" upon a slip).
  - Slips, triggers, and recovery attempts must be recorded constructively as actionable learning data without moralizing, punitive, or shame-based language.
  - Progress feedback must emphasize rolling trend metrics (e.g., consistency over 7/30/90 days, reduction in trigger intensity) rather than fragile all-or-nothing streaks.
- **Medical Disclaimer**:
  - Life OS is a personal habit and productivity tool.
  - The application must never claim to diagnose, treat, prevent, or cure medical conditions, clinical dependencies, or substance use disorders. Disclaimers must be clearly displayed where habit management is configured.

---

## 5. Financial Architecture and Currency Rules

### 5.1 Exact Monetary Precision
- **Data Type**: All monetary values must be stored in PostgreSQL as `NUMERIC(14, 2)` / `DECIMAL(14, 2)` and mapped to `Prisma.Decimal` in TypeScript.
- **Prohibition**: Floating-point types (`FLOAT`, `REAL`, JavaScript `number`) are strictly prohibited for monetary storage and calculation.
- **Rounding**: Standard half-up (`ROUND_HALF_UP`) rounding must be used when computing averages or percentage splits.
- **Storage vs. Display Separation**: Fixed `NUMERIC(14, 2)` database precision is strictly separated from currency display formatting (e.g., `USD` and `EGP` display 2 decimal places, while `SYP` displays 0 decimals for whole cash amounts or 2 decimals when fractional amounts exist, using display-only `ROUND_HALF_UP`).

### 5.2 Supported Currencies & Strict Isolation
- **Day-One Currencies**: Life OS strictly supports three currencies from the first usable release:
  1. `USD`: US Dollar
  2. `EGP`: Egyptian Pound
  3. `SYP`: New Syrian Pound
- **Confirmed Product Decision: New Syrian Pound Denomination Only**:
  - Life OS exclusively records new financial transactions in the new Syrian pound denomination (`SYP`).
  - Historical expenses using the old Syrian pound denomination are outside the project's scope and must not be supported.
  - Treat every `SYP` amount entered or stored by Life OS as an amount in the new Syrian pound denomination.
  - Do not add a distinction between old and new Syrian pounds.
  - Do not add historical redenomination, conversion, import, or normalization logic for old Syrian pound values.
  - Do not add fields, database tables, UI controls, or configuration options for the old denomination.
- **Mandatory Currency Tagging**: Every monetary transaction, budget, and savings target must store an explicit ISO 4217 currency code (`USD`, `EGP`, or `SYP`).
- **Strict Currency Isolation**: Never add, subtract, or compare monetary amounts in different currencies as if they were equivalent. Totals, budgets, and cash flow reports must be computed independently per currency.
- **No Currency Conversion**: Automatic currency conversion is strictly out of scope. Do not create exchange-rate tables, external rate scrapers, or third-party conversion API calls.

---

## 6. Engineering Standards and Code Quality

### 6.1 Verification and Testing Honesty
- **Rule**: Never state that a test, build, lint check, or verification step passed unless the command was actually executed and its output inspected.
- **Rule**: If a test fails, an edge case is unhandled, or a requirement remains untested, document it explicitly in the development log and relevant issue notes.
- **Rule**: Write automated unit and integration tests for all business-critical logic (e.g., financial balance calculations, habit recurrence schedules, goal completion algorithms, authorization rules).

### 6.2 Scope Discipline and Diff Hygiene
- **Rule**: Modify only files directly relevant to the current task. Do not refactor unrelated code, reformat files arbitrarily, or alter dependencies outside the active scope.
- **Rule**: Avoid adding third-party npm packages when standard library or simple utility functions suffice. Every new dependency increases maintenance burden and security attack surface.

### 6.3 Documentation Synchronization
- **Rule**: Whenever an architectural decision, API contract, database schema, or functional behavior is modified, the corresponding documentation (`docs/PROJECT.md`, `docs/REQUIREMENTS.md`, `docs/ADR/`, etc.) must be updated in the same work unit.
- **Rule**: Record all milestone completions, technical discoveries, and unresolved decisions in `docs/DEVELOPMENT_LOG.md`.

### 6.4 Continuous Integration and Pipeline Hygiene
- **Rule**: All pull requests and pushes to `main` or verification branches must pass the automated GitHub Actions CI pipeline (`.github/workflows/ci.yml`).
- **Rule**: CI operates under frozen-lockfile installation (`pnpm install --frozen-lockfile`), validating TypeScript, ESLint, Vitest, Web build, and Android bundle export.
- **Rule**: CI must maintain minimal read-only permissions (`contents: read`) and zero dependency on remote production credentials or telemetry services.

### 6.5 Safe Disposable Database & Integration Testing
- **Rule**: Real PostgreSQL integration tests must be executed via `pnpm test:integration:db` using `vitest.integration.config.mts`.
- **Safety Guard**: All integration test runs MUST invoke `assertSafeTestDatabaseUrl()` (`packages/database/test/integration/safety-guard.ts`). Tests are strictly forbidden from executing against any database that is not on a local loopback (`127.0.0.1` or `localhost`) or whose database name does not contain `test`.
- **Production & Staging Protection**: Never point database integration tests or destructive wipe workflows (`POST /api/data/wipe`) to remote Staging or Production databases.

### 6.6 Native Mobile Platform Boundaries & Genuine Integrations
- **Rule**: Mobile services in `apps/mobile/src/services/` must utilize genuine native modules:
  - `expo-secure-store` for sensitive authentication credentials (encrypted in Android Keystore).
  - `@react-native-async-storage/async-storage` for non-sensitive user preferences.
  - `expo-local-authentication` for real hardware biometric prompts without storing biometric telemetry.
  - `expo-notifications` for local Android notification channels (`lifeos-daily-planning`, `lifeos-habits`) with localized bilingual strings.
- **Dependency Guardrail**: All mobile dependencies must strictly adhere to the Expo SDK 58 compatibility matrix. Verify compatibility via `npx expo install --check` and `npx expo-doctor`.

### 6.7 Zero-Telemetry Privacy & Environment Isolation (`FR-DATA-002`)
- **Prohibition**: Introducing Google Analytics, Mixpanel, PostHog, Segment, Sentry, Datadog, LogRocket, session replays, behavioral tracking, or external crash reporters is strictly prohibited.
- **Environment Isolation**: Staging and Preview environments must maintain completely isolated credentials from Production. Never connect Production databases or copy Production data into Preview or Staging deployments.

---

## 7. Pre-Implementation Checklist for Agents

Before implementing code in any future phase, an agent must verify:
- [ ] Have I thoroughly read `docs/PROJECT.md` and `docs/REQUIREMENTS.md`?
- [ ] Does this task belong to the currently approved Phase according to `docs/PHASES/ROADMAP.md`?
- [ ] Are all dependencies of this phase satisfied?
- [ ] Does my implementation keep AI confined to Smart Capture and avoid paid APIs, telemetry, and microservices?
- [ ] Are API routes structured to execute within Vercel Hobby execution limits (stateless, sub-200ms target)?
- [ ] Are all monetary operations using `Prisma.Decimal` and tagged with `USD`, `EGP`, or `SYP` (New Syrian Pound only, no old denomination logic) without cross-currency mixing?
- [ ] Does this UI work support both English (LTR) and Arabic (RTL)?
- [ ] Does this UI work support both Light and Dark themes via tokens?
- [ ] Are all user-facing strings abstracted into localization files?
- [ ] Does this UI work adhere to the web/mobile platform boundaries (`animate` for web, `animate-expo` for Expo, `apple-design` principles only on mobile, no unauthorized dependencies)?
- [ ] Are database operations routed through the backend API with Prisma migrations?
- [ ] Are integration tests executed strictly against verified local disposable databases (`pnpm test:integration:db`)?
- [ ] Have I written and executed automated tests to verify my work?
- [ ] Have I recorded my activities and any open decisions in `docs/DEVELOPMENT_LOG.md`?

