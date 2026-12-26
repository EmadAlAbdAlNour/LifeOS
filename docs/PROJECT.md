# Life OS — Project Specification (docs/PROJECT.md)

---

## 1. Executive Summary and Product Vision

### 1.1 Vision Statement
**Life OS** is a cohesive, self-contained, personal life-management platform designed to help its owner master daily responsibilities, overcome unwanted habits through positive behavioral replacement, coordinate multi-stage projects, achieve measurable personal and financial goals, and maintain total data privacy.

### 1.2 Target Audience and Operational Scope
- **Account Isolation with Shared Learning**: Each account owns and controls its personal LifeOS data. Accounts may contribute privacy-preserving Smart Capture phrase patterns to a shared product-wide learning library; no personal records are shared between accounts.
- **Unified Dual-Client Experience**: The owner interacts with the system through two complementary clients:
  1. A responsive **Web Dashboard** for desktop, laptop, and tablet productivity.
  2. A native-feeling **Mobile Application** (targeting Android as the primary device, with cross-platform capability for iOS) for rapid capture, on-the-go habit check-ins, and notifications.
- **Architectural Symmetry**: Both clients offer near-identical functional capabilities, communicating with a unified backend API and a single PostgreSQL database.
- **Design Philosophy**: Minimalist, distraction-free, and refined, drawing inspiration from Apple's design principles with fluid micro-interactions, high typographical clarity, and consistent spatial rhythm.

### 1.3 Fundamental Non-Negotiable Constraints
1. **AI as a bounded fallback, not the primary parser**: Smart Capture runs deterministic local parsing first and uses the configured server-side AI interpreter only when local parsing cannot confidently classify the request. AI output remains a proposal and never writes domain data without user confirmation.
2. **Target Hosting Target: Vercel Hobby & Separate Managed PostgreSQL**:
   - The web application and backend API are co-located in `apps/web` and deployed to the **Vercel Hobby** free plan.
   - All API endpoints operate within Vercel serverless boundaries (stateless execution, configurable up to a 300-second execution duration ceiling under Vercel Fluid Compute per official documentation, October 2026; engineered toward a non-guaranteed internal target of sub-200ms response times for typical operations).
   - PostgreSQL is hosted on a separate managed provider evaluated in Phase 4, with mandatory connection pooling. Vercel Hobby does not include an unlimited built-in database.
   - Cloud free tiers are not assumed to remain free indefinitely. A local Docker Compose PostgreSQL configuration is maintained as a zero-cost, permanent self-hosted fallback.
3. **Supported Currencies and Exact Decimal Precision**:
   - Strictly supports three currencies from day one: US Dollar (`USD`), Egyptian Pound (`EGP`), and New Syrian Pound (`SYP`).
   - Confirmed product decision: Life OS exclusively records new expenses and financial transactions in the new Syrian pound denomination (`SYP`). Historical expenses using the old denomination, redenomination, conversion, and normalization logic are strictly out of scope.
   - All monetary amounts are stored as exact PostgreSQL `NUMERIC(14, 2)` / `DECIMAL(14, 2)` mapped to `Prisma.Decimal`. Floating-point binary types are strictly prohibited.
   - Strict currency isolation is enforced: amounts in different currencies are never added, subtracted, or compared as equivalent. Automatic currency conversion and exchange-rate providers are strictly excluded.
4. **Strict Data Privacy and Ownership**: Personal domain records remain private to their owner, with full structured JSON export capabilities and no external telemetry. The shared Smart Capture learning library stores only keyed, non-reversible phrase fingerprints and abstract action-kind hints; it never stores raw prompts, titles, descriptions, financial amounts, dates, notes, habits, goals, or account identifiers. A pattern becomes reusable only after confirmation from two distinct accounts.
5. **Day-One Localization and Theming**: English and Arabic (with authentic LTR and RTL structural layout mirroring) and Light and Dark themes apply from the very first usable release.

---

## 2. Proposed Repository Architecture

The project is structured as a **monorepo** using `pnpm` workspaces and `Turborepo` to maximize code reuse, enforce end-to-end type safety, and eliminate redundant logic across client and server boundaries.

```
LifeOS/
├── .github/
│   └── workflows/              # GitHub Actions CI workflow (ci.yml)
├── apps/
│   ├── web/                    # Next.js Web Dashboard & Serverless API Routes (/api/*)
│   └── mobile/                 # React Native + Expo Mobile Application (Android primary)
├── packages/
│   ├── contracts/              # Shared TypeScript interfaces, DTOs, and API endpoints
│   ├── validation/             # Shared Zod validation schemas for all domain entities
│   ├── api-client/             # Dedicated typed fetch client shared by web and mobile
│   ├── design-tokens/          # Cross-platform design tokens (colors, spacing, typography)
│   ├── database/               # Prisma schema, migrations, and shared Prisma client
│   └── config/                 # Shared ESLint, Prettier, and TypeScript configurations
├── docs/                       # Architectural specifications, ADRs, requirements, roadmap
│   ├── ADR/
│   └── PHASES/
└── .agents/                    # Agent instructions and workspace configurations
    └── skills/                 # Evaluated agent skills (Installed in Phase 0.5)
```

> **Note on Monorepo Structure**: The directory structure above is implemented via pnpm workspaces and Turborepo. Shared contracts and validation were established in Phase 2; design tokens and UI prototypes were completed in Phase 3; database schema, authentication foundation, and api-client were completed in Phase 4; core backend modules and PostgreSQL integration were verified in Phase 5; the web dashboard was verified in Phase 6; and mobile client foundation with genuine native Android OS integrations was verified in Phase 7. Phase 8 (Production Deployment & Operations) is currently Not Started.

### 2.1 Sharing Strategy: Shared vs. Platform-Specific Code

| Layer | Shared Packages | Platform-Specific (`apps/web`) | Platform-Specific (`apps/mobile`) |
| :--- | :--- | :--- | :--- |
| **API Contracts** | `packages/contracts`: Request/response shapes, error envelopes, HTTP routes | Consumed via typed fetch client & route handlers | Consumed via typed fetch client |
| **Validation** | `packages/validation`: Zod schemas for forms and API payloads | Server-side route handler validation & form validation | Client-side form validation |
| **API Client** | `packages/api-client`: Typed fetch abstraction, error decoding | Web cookie credentials adapter | Bearer token / SecureStore adapter |
| **Design Tokens** | `packages/design-tokens`: Color palettes (light/dark), spacing scale, typography values | CSS custom properties / CSS Modules | React Native StyleSheet token constants |
| **Database** | `packages/database`: `schema.prisma`, migrations, and Prisma client | Consumed by Next.js Route Handlers via connection pooler | *No direct connection* (isolated via API) |
| **Localization** | Translation key definitions, Arabic/English translation dictionaries | Web i18n provider, LTR/RTL CSS direction, HTML `<bdi>` | React Native I18nManager / Expo localization |
| **UI Components** | *None shared directly* (evaluated in Phase 0.5, implemented in Phase 3) | Semantic HTML5, CSS Grid/Flexbox, web gestures | React Native primitives (`View`, `Text`, `Pressable`, FlashList) |
| **Storage / State** | Query keys, data fetching hooks patterns | Browser LocalStorage / IndexedDB / Cookies | Expo SecureStore / MMKV / AsyncStorage |

---

## 3. Technology Direction & Evaluation

### 3.1 Web Client: Next.js + TypeScript
- **Framework**: Next.js (App Router) paired with TypeScript.
- **Styling**: Vanilla CSS / CSS Modules utilizing semantic design tokens derived from `packages/design-tokens`. Avoids unconstrained utility overhead while maintaining precise control over RTL layout mirroring.
- **Features**: Fast initial render, high accessibility, responsive layouts supporting desktop monitors, laptops, and tablets.

### 3.2 Mobile Client: React Native + Expo + TypeScript
- **Framework**: React Native with Expo (Managed Workflow) and TypeScript.
- **Primary Target**: Android (targeting modern Android 10+ devices), developed and tested using Android Studio / Expo Go on Windows.
- **Cross-Platform Compatibility**: Maintained to allow future iOS builds without architectural rewrites.
- **Native Capabilities**: Local push notifications for reminders, biometrics (fingerprint/face unlock) for financial privacy, offline-first caching for daily habit check-ins.

### 3.3 Backend Architecture: Integrated Next.js API Routes on Vercel Hobby
As resolved in [ADR 0001](file:///c:/Users/Emad/Desktop/LifeOS/docs/ADR/0001-initial-architecture.md), the backend API is implemented as **Integrated Next.js App Router Route Handlers (`apps/web/src/app/api`)**:
- **Cohesive Deployment**: Deploys as part of the Next.js application on Vercel Hobby, eliminating the need to provision, configure, and maintain a separate container host.
- **Serverless Runtime Compliance**: All endpoints are deterministic and engineered toward a non-guaranteed internal target of $<200$ms, operating well within Vercel Hobby's platform duration ceiling (configurable up to 300 seconds under Vercel Fluid Compute, per official documentation October 2026).
- **Mobile Access**: The Expo mobile app invokes standard REST endpoints at `https://<project>.vercel.app/api/*` using token-based authentication.
- **Connection Pooling**: Serverless functions connect to PostgreSQL through a transaction connection pooler (mandatory to prevent serverless connection exhaustion) and use a separate direct URL for Prisma migrations.

### 3.4 Database & ORM: PostgreSQL + Prisma
- **PostgreSQL**: Industry-standard relational database guaranteeing ACID compliance, rich indexing (B-tree, GIN for note searching), relational constraints, and precise decimal types (`DECIMAL(14, 2)`) for financial records.
- **Prisma ORM**: Located in `packages/database`, providing declarative schema definition (`schema.prisma`), fully typed database client generation, and deterministic, version-controlled database migrations.

### 3.5 Monorepo Tooling: pnpm + Turborepo
- **pnpm**: Fast, disk-efficient package manager with strict symlink-based dependency isolation, preventing phantom dependencies.
- **Turborepo**: Zero-configuration task pipeline orchestrating builds, type-checking, linting, and tests with intelligent caching.

### 3.6 Exclusion of Inappropriate Technologies
- **No Microservices**: A distributed microservices architecture adds unwarranted network latency, operational overhead, and orchestration complexity. A clean modular monolith is required.
- **No Kubernetes**: Container orchestration clusters violate the zero-cost requirement and introduce immense maintenance overhead.
- **AI Only in Smart Capture (ADR-0002)**: No AI/LLMs anywhere else; deterministic system behavior outside capture interpretation.

---

## 4. Functional Domain Modules

### 4.1 Home and Daily Planning
- **Daily Focus**: A dynamic dashboard surfacing today's highest-priority tasks, scheduled habit check-ins, and impending deadlines.
- **Overdue Task Visibility**: Prominently highlights overdue items without burying them in historical lists.
- **Progress Snapshot**: Summarizes daily completion percentages for tasks and habit replacement behaviors.
- **Quick Action Center**: One-touch entry for logging expenses, recording slips or replacement habits, and capturing rapid thoughts.

### 4.2 Habit Management (Core Feature)
Habit modification is an essential pillar of Life OS, built around psychological research on the habit loop (cue $\rightarrow$ routine $\rightarrow$ reward):
- **Dual Linked Workflows**:
  1. *Reducing / Stopping Unwanted Habits*: Users define an unwanted behavior, its desired outcome, and record observed cues (triggers, times of day, locations, emotional states, stress levels) and negative consequences.
  2. *Developing Positive Replacement Habits*: For every unwanted habit, users can define an actionable replacement behavior (e.g., replacing late-night snacking with drinking herbal tea). Positive habits can also be created independently.
- **Distinction of Habit Concepts**:
  - **Habit Definition**: The core identity of the habit (name, category, unwanted vs. positive, replacement link, motivation, cue catalogue).
  - **Habit Schedule**: The target rules for frequency (e.g., daily, specific days of week, target maximum frequency for unwanted habits).
  - **Habit Check-In / Record**: Individual occurrences capturing completions, resisted triggers, slips, contextual notes, and recovery actions.
- **Non-Punitive Feedback Mechanics**:
  - No moralizing language: Slips are logged neutrally as data points for reflection ("Trigger observed; replacement attempted"), not failures.
  - No punitive streak resets: A single slip never resets a counter to zero. Progress is evaluated via rolling consistency rates (e.g., 85% success over the past 30 days) and trigger reduction velocity.
- **Medical Disclaimer**: Habit management is strictly a personal productivity framework. It explicitly disclaims diagnosing or treating medical conditions, clinical substance addictions, or mental health disorders.

### 4.3 Tasks
- **Full Lifecycle**: Create, update, organize, complete, and delete tasks.
- **Organization**: Assign priorities (P1-Urgent to P4-Low), statuses (Todo, In Progress, Blocked, Done, Cancelled), due dates, and estimated durations.
- **Interconnected Context**: Tasks can exist independently or link directly to a specific Project and high-level Goal.
- **Schedule-Anchored Recurrence Engine**:
  - Supports deterministic recurrence patterns (`DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY`).
  - Next due date is calculated based on its **schedule anchor** (not the completion timestamp).
  - Completing an overdue recurring task advances to the next upcoming scheduled date, preventing backlogged cascades. Duplicate pending instances are prevented via unique constraint on `(parentTaskId, dueDate)`.

### 4.4 Projects
- **Scope & Hierarchy**: Multi-stage initiatives containing milestones and linked tasks.
- **Automated Progress Tracking**: Project completion percentages are dynamically calculated from the status of linked milestones and tasks: $\frac{\text{Completed Tasks}}{\text{Total Linked Tasks}} \times 100$.
- **Lifecycle Management**: Active, On Hold, Completed, and Archived states, ensuring closed projects do not clutter active views while preserving historical records.

### 4.5 Goals
- **S.M.A.R.T. Framework**: Specific, Measurable, Achievable, Relevant, and Time-bound target tracking.
- **Target Metrics**: Supports quantitative targets (`NUMERIC`), task-aggregation targets (`TASK_AGGREGATE`), and habit-consistency targets (`HABIT_CONSISTENCY`).
- **Formulaic Progress**: Progress calculations are transparent and deterministic:
  $$\text{Progress \%} = \min\left(100, \max\left(0, \frac{\text{currentValue} - \text{initialValue}}{\text{targetValue} - \text{initialValue}} \times 100\right)\right)$$

### 4.6 Personal Finances
- **Transaction Ledger**: Double-entry-inspired record of income and expenses with timestamps, payment methods, and notes.
- **Supported Currencies**: Native support from the first usable release for:
  1. `USD`: US Dollar ($)
  2. `EGP`: Egyptian Pound (E£ / ج.م)
  3. `SYP`: New Syrian Pound (LS / ل.س)
- **Confirmed Product Policy: New Syrian Pound Denomination Only**:
  - Life OS strictly uses the new Syrian pound denomination (`SYP`) for all Syrian pound transactions.
  - The application only records new expenses and financial transactions; historical expenses using the old Syrian pound denomination are outside project scope and must not be supported.
  - Treat every `SYP` amount entered or stored as an amount in the new Syrian pound denomination.
  - No distinction between old and new Syrian pounds exists in the data model or UI.
  - No historical redenomination, conversion, import, or normalization logic for old Syrian pound values is supported.
  - No fields, database tables, UI controls, or configuration options for the old denomination shall be introduced.
- **Monetary Storage & Precision**:
  - All monetary values are stored as PostgreSQL `NUMERIC(14, 2)` / `DECIMAL(14, 2)` mapped to `Prisma.Decimal`. Floating-point types (`FLOAT`/`REAL`/JS `number`) are strictly prohibited.
  - **Scope and Limitations of NUMERIC(14, 2)**:
    - *Scope*: 14 total digits with 2 decimal places accommodates amounts up to `999,999,999,999.99`, or just under one trillion currency units. In the new Syrian pound denomination, amounts are normalized and standard; this capacity easily accommodates any realistic personal transaction or multi-decade savings target across `USD`, `EGP`, and new `SYP`, while guaranteeing exact 2-decimal precision for sub-units (cents/piastres/subunits).
    - *Limitations*: Tailored specifically for 2-decimal currencies. It does not natively support 3-decimal currencies (e.g., `KWD`, `BHD`) or fractional sub-cent rates (such as micro-fees or investment fractions) without a future schema migration. This is an intentional boundary for a personal management system.
- **Separation of Storage from Display Formatting**:
  - Database storage remains uniformly `DECIMAL(14, 2)` for all transactions.
  - Display formatting is currency-specific and locale-aware using `Intl.NumberFormat`:
    - `USD`: Displayed with 2 decimal places (e.g., `$1,250.50` in EN, `١٬٢٥٠٫٥٠ $` in AR).
    - `EGP`: Displayed with 2 decimal places (e.g., `EGP 1,250.50` or `١٬٢٥٠٫٥٠ ج.م`).
    - `SYP`: Displayed with 0 decimal places for whole cash amounts (e.g., `SYP 250` or `٢٥٠ ل.س`), or 2 decimal places when fractional amounts exist. Display rounding uses standard half-up (`ROUND_HALF_UP`) formatting without altering stored values.
- **Strict Currency Isolation**:
  - Amounts in different currencies must never be added, subtracted, or compared as equivalent.
  - Monthly cash flows, budgets, and savings goals are calculated and presented independently per currency.
  - Automatic currency conversion is strictly out of scope; no synthetic exchange rates or third-party conversion APIs.
- **Budgeting Engine**: Monthly spending limits per category with proactive threshold warnings (80% and 100% alerts).
- **Savings Targets**: Dedicated funds with target amounts, target dates, and allocated savings amounts per currency.
- **Complete Financial Privacy**: Zero bank scraping APIs (no Plaid). All records are entered manually or imported via local CSV.

### 4.7 Notes
- **Rich Markdown Support**: Clean, distraction-free text editing with full Markdown parsing.
- **Explicit Relational Associations**: Notes link to domain entities via explicit nullable foreign keys in the `Note` table (`taskId`, `projectId`, `goalId`, `habitDefinitionId`), ensuring database-enforced relational integrity.
- **Intentional Note Deletion Behavior**:
  - *Referential Integrity*: Foreign keys use `ON DELETE SET NULL` at the database level to prevent foreign key constraint violations and guarantee that deleting a task, project, goal, or habit does **not** cause accidental cascading data loss of personal reflections, research, or notes.
  - *Avoiding Silent Orphaning*: To ensure detached notes are not lost in the general archive without context, unlinking preserves historical contextual metadata (e.g., parent entity title and detachment timestamp).
  - *Open Product Decision*: The exact UX prompt flow upon deleting a parent entity with attached notes (Option A: prompt user to keep note in an "Unlinked Inbox" vs. delete note with parent; Option B: disallow deletion until notes are explicitly unlinked; Option C: auto-detach with visual context banner) is documented as an explicit open decision to be aligned with the owner before Phase 4.
- **Search & Retrieval**: Deterministic substring search across titles/content with Arabic-aware normalization and ranking (no FTS/GIN index at personal scale; see ADR-0002).

### 4.8 Settings and Personalization (Mandatory Day-One)
- **Localization (English & Arabic)**:
  - System-wide language toggle persisting across sessions.
  - Complete structural LTR (English) and RTL (Arabic) layout mirroring.
  - Proper bidirectional Unicode rendering for mixed strings, numbers, dates, and currencies.
  - 100% externalized string dictionaries; zero hard-coded strings.
- **Theming (Light & Dark)**:
  - Dedicated Light and Dark themes designed for visual refinement and Apple-like elegance.
  - System preference auto-detection with manual override.
  - Strict compliance with WCAG 2.1 AA contrast standards.
- **Data Sovereignty**:
  - One-click full export of all user tables to a standardized JSON archive.
  - Documented backup (`pg_dump`) and restore (`pg_restore`) scripts.

---

## 5. Design Direction and Agent Skills Strategy

### 5.1 Design Philosophy: Apple-Inspired Minimalism
The visual and interactive design of Life OS is guided by key Apple Human Interface Principles:
1. **Clarity**: Uncluttered layouts, ample negative space, crisp typography hierarchies, and intuitive visual cues.
2. **Deference**: The interface recedes into the background, prioritizing user content, tasks, and data.
3. **Depth & Texture**: Subtle glassmorphism, refined surface elevation, smooth transitions, and tactile micro-animations.

### 5.2 Emil Kowalski Agent Skills Integration Strategy
The repository includes `.agents/skills/` designed to house design instructions from [Emil Kowalski's skills repository](https://github.com/emilkowalski/skills).
- **Evaluation & Installation**: In Phase 0.5, the skills repository was formally inspected, verified for Antigravity compatibility and MIT licensing, and 12 relevant skills were installed into `.agents/skills/` (documented in `docs/UI_SKILLS.md`).
- **Phase 3 Implementation**: In Phase 3, shared design tokens (`packages/design-tokens`) and static UI prototypes apply these skills within strict platform boundaries (DOM/CSS for web; native components for mobile).
- **Platform Separation**: Shared design tokens (`packages/design-tokens`) guide visual consistency, while web and mobile use their respective native component implementations.

---

## 6. Infrastructure and Zero-Recurring-Cost Strategy

### 6.1 Target Free-Tier Hosting Topologies

| Component | Target Provider | Operational Role | Constraints & Free-Tier Characteristics |
| :--- | :--- | :--- | :--- |
| **Web Dashboard & API** | **Vercel Hobby** | Hosts Next.js frontend and serverless API route handlers | Free hobby tier; platform execution ceiling configurable up to 300s under Vercel Fluid Compute (per official documentation, October 2026); non-guaranteed engineering target $<200$ms. |
| **Managed Database** | **Neon PostgreSQL** | Dedicated managed PostgreSQL with transaction connection pooler | Selected provider; runtime queries use pooled connection (`DATABASE_URL`); migrations use direct unpooled connection (`DIRECT_URL` / `DATABASE_URL_UNPOOLED`); Prisma ORM v7 with `@prisma/adapter-neon`. |
| **Mobile Client** | **Expo / EAS** | Android application distribution and builds | Free EAS build allowance (30 builds/month) or unlimited local Android Studio builds on Windows. |
| **Self-Hosted Fallback** | **Local Docker** | Complete self-contained backup environment | `docker-compose.yml` running local PostgreSQL 16 instance on personal hardware with zero vendor dependency. |

### 6.2 PostgreSQL Provider Portability & Neon Architecture
With Neon PostgreSQL selected as approved for Phase 4:
1. **PostgreSQL & Prisma Compatibility**: Full compatibility with standard PostgreSQL (v15+) and Prisma ORM v7 (`@prisma/client@7.10.1`, `@prisma/adapter-neon@7.10.1`) without proprietary dialect dependencies.
2. **Serverless Connection Pooling**: Runtime route handlers connect via Neon's pooled connection string (`DATABASE_URL` with `-pooler`) using the `@prisma/adapter-neon` serverless driver adapter.
3. **Dedicated Migration Connection**: Direct unpooled connection URL (`DIRECT_URL` / `DATABASE_URL_UNPOOLED`) configured in `prisma.config.ts` for `prisma migrate deploy` and CLI commands requiring session locks.
4. **Empirical Free-Tier Verification**: Neon provides a generous free tier (0.5 GiB storage, connection pooling via PgBouncer, compute pausing when idle).
5. **Data Export & Migration Portability**: Standard, unrestricted database dump and restore compatibility using native `pg_dump` and `pg_restore` utilities with zero proprietary storage lock-in.
6. **Local Development Fallback**: Full operational parity with a local containerized PostgreSQL instance (`docker-compose.yml`) for offline development, integration testing, and disaster recovery.

### 6.3 Free-Tier Operational Risks & Verification Rules
- **No Eternal Free Guarantee**: Cloud provider free tiers can change policies, reduce quotas, or introduce fees. Life OS treats cloud free tiers as convenience runtimes, not permanent dependencies.
- **Database Sleeping**: Free-tier serverless PostgreSQL providers spin down or pause after periods of inactivity. Route handlers must handle connection pool warm-up gracefully without crashing.
- **Storage Limits**: Free tiers typically cap storage between 500MB and 1GB. Because Life OS stores structured relational records and text notes without heavy media hosting, this provides ample headroom, but usage must be monitored.
- **Backup Verification**: The owner must maintain an automated daily `pg_dump` backup script exporting snapshots to secure local storage.

### 6.4 Continuous Integration Architecture
- **Automated Workflow**: `.github/workflows/ci.yml` runs on GitHub Actions upon pull requests to `main` and pushes to `main` / verification branches.
- **Verification Gates**: Runs under Node.js 24 and frozen-lockfile `pnpm@11.22.0` with an ephemeral PostgreSQL 16 service container, validating full workspace typechecks (`pnpm typecheck`), web linting (`pnpm lint`), Vitest automated tests (`pnpm test`, 439 tests), real PostgreSQL integration tests (`pnpm test:integration:db`, 22 tests), Next.js 16 production build (`pnpm build:web`), and Expo Android bundle export (`expo export --platform android`).
- **Security & Privacy**: Zero secrets required for baseline builds; `contents: read` permissions; zero external telemetry or third-party reporting services.

### 6.5 Hosted Staging Verification Architecture
- **Vercel Preview**: Every push to verification branches triggers an automated Vercel Preview deployment (`https://lifeos-*.vercel.app`).
- **Strict Environment Isolation**: Production credentials and databases are never exposed or shared with Preview deployments. Preview operates with isolated secrets (`DATABASE_URL`, `JWT_SECRET`, etc.).
- **Zero-Telemetry Policy (`FR-DATA-002`)**: Both web and mobile clients enforce zero tracking, zero analytics SDKs, and zero external crash reporting.

---

## 7. Windows Development Environment Specifications

Development for Life OS is conducted on a **Windows 11** workstation:
- **Shell**: PowerShell 7+ and Git Bash.
- **Node Environment**: Node.js v20+ LTS managed via `nvm-windows`.
- **Package Management**: `pnpm` configured for Windows symlink compatibility (`corepack enable pnpm`).
- **Mobile Toolchain**: Android Studio Ladybug/Koala, Android SDK Platform 34+, Android Virtual Device (AVD) emulator, and physical Android test devices running Expo Go over local Wi-Fi / USB debugging.
- **Line Endings & Pathing**: Git configured with `core.autocrlf = true` or strict `.gitattributes` (`* text=auto eol=lf`).

---

## 8. Web-First Reference Implementation & Parallel Mobile Track

To ensure engineering efficiency and rapid feedback loops:
1. **Web Dashboard as Reference Implementation**: `apps/web` is developed first in Phase 6 as the primary desktop and tablet reference implementation. It exercises the full API contract surface, establishes visual standards via `packages/design-tokens`, and validates form validation schemas.
2. **Parallel Mobile Development Track**: Once Phase 5 core backend modules are implemented and verified, Phase 7 (Expo Mobile) can proceed concurrently. Mobile developers utilize the already-verified API endpoints, DTO contracts, and design tokens, referencing the web dashboard for behavioral and visual parity.


## 9. Shared Smart Capture Learning

Smart Capture uses a three-stage path: deterministic local parsing, the shared learning library, then the server-side AI fallback. Both web and mobile use the same authenticated API and PostgreSQL library.

- The library is cross-account and cross-device; it is not browser storage or per-user memory.
- Contributions are sent only after a user reviews and successfully saves a single, unambiguous AI-interpreted action.
- PostgreSQL stores an HMAC fingerprint of a normalized phrase shape, locale, abstract action kind, and independent confirmation metadata only. Numeric values are normalized into slots before hashing.
- Raw user text and interpreted action payloads are never persisted in the shared library.
- A pattern remains pending until two distinct authenticated accounts independently confirm the same action kind. Repeated submissions from the same account do not increase the confirmation count.
- The library learns exact normalized phrase fingerprints and a second generalized feature signature built only from allow-listed intent/object classes plus date/time/amount-presence flags. Generalized templates require three distinct accounts to agree; exact phrase patterns require two. Unknown feature combinations fall back to AI.
- Shared learning is best-effort. If the library is unavailable, Smart Capture continues with local parsing and AI fallback.
- HMAC uses the existing RATE_LIMIT_HASH_SECRET; this secret must be stable and identical across all app instances sharing the database.

## 10. Connected System (branch `feat/connected-system`, pending verification/PR)

Owner-approved 2026-12-26; architecture in ADR-0002 and
`docs/architecture/LIFEOS_CONNECTED_ARCHITECTURE_AUDIT.md` /
`LIFEOS_CONNECTED_IMPLEMENTATION_PLAN.md`. This section describes the branch
implementation, not production, until CI passes and the owner merges.

- Direct optional FKs only: Habit→Goal, SavingsTarget→Goal,
  Transaction→Project, one optional Life Area per task/project/goal/habit/note
  (finance excluded initially). No polymorphic linking, no many-to-many goals.
- Detail pages + Related Items, searchable/paginated EntityPicker, and mobile
  relationship parity are acceptance criteria, not web-only extras.
- Universal Inbox membership is explicit (`inboxAt` set by Save to Inbox);
  a deliberately unlinked record is not unprocessed. No generic inbox table,
  no persisted raw Smart Capture text.
- Search is deterministic substring + Arabic-aware normalization/ranking over
  PostgreSQL; no external/vector search. Organize suggestions are transparent
  deterministic rules with reasons and dismissals; nothing auto-modifies.
- Money remains exact decimal strings/BigInt cents, per-currency only
  (USD/EGP/new SYP), never combined or converted. Dashboard finance DTOs carry
  decimal strings; chart series are display-only.
- AI remains confined to Smart Capture interpretation (ADR-0002). Pickers,
  search, dashboard, calendar, roadmap, and organize are deterministic.
