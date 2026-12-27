# ADR 0001: Initial Architecture, Technology Stack, and Operational Model

- **Status**: **Decided (Phase 0 Baseline Update)**
- **Date**: 2026-10-28
- **Authors**: Life OS Core Architecture Team
- **Deciders**: Project Owner, Engineering Leads
- **Context Version**: Phase 0 Confirmed Architecture

---

## 1. Context and Problem Statement

Life OS is a private, personal life-management platform designed to help its owner master daily responsibilities, overcome unwanted habits through positive behavioral replacement, coordinate multi-stage projects, achieve measurable personal and financial goals, and maintain complete data ownership.

To deliver an optimal personal management experience, the product must satisfy the following core requirements:
1. Provide a responsive **Web Dashboard** for deep work, planning, and desktop productivity.
2. Provide a native-feeling **Mobile Application** (targeting Android as the primary handheld device) for on-the-go quick capture, habit check-ins, and notifications.
3. Maintain near-identical functional capabilities and a consistent design language across both clients.
4. Ensure all client interactions synchronize with a single centralized data store.
5. Target deployment to **Vercel Hobby (free plan)**, with a goal of keeping recurring hosting costs at zero where practical.
6. Strictly **exclude artificial intelligence services, machine learning models, and paid third-party APIs**.
7. Deliver **full English and Arabic localization (with authentic LTR and RTL layout mirroring)** and **Light and Dark themes** from the very first usable release.
8. Support three explicit currencies from the first usable release: **US Dollar (`USD`)**, **Egyptian Pound (`EGP`)**, and **New Syrian Pound (`SYP`)**, using exact decimal precision and strict currency isolation.

---

## 2. Decision Drivers

- **Simplicity and Operational Minimalism**: Minimize moving parts and vendor accounts for a single-owner personal system.
- **Target Hosting Environment Compatibility**: Align directly with Vercel Hobby runtime constraints and serverless boundaries.
- **End-to-End Type Safety**: Shared contracts and schemas from database entities to UI components using TypeScript.
- **Cost Minimization & Realistic Expectations**: Zero-recurring-cost architecture on verified free tiers without assuming third-party tiers remain free indefinitely.
- **Data Sovereignty and Privacy**: Absolute privacy of financial data, habit reflections, and notes with zero third-party telemetry, behavioral tracking, or external analytics SDKs, while utilizing secure cloud-hosted persistence for cross-client synchronization.
- **Bilingual & Dual-Theme First**: Full LTR/RTL structural symmetry and WCAG AA contrast compliance across both platforms from day one.
- **Deterministic Financial Integrity**: Exact decimal arithmetic (`DECIMAL(14, 2)`) with strict currency isolation.

---

## 3. Evaluated Technology Stack

### 3.1 Web Client: Next.js + TypeScript
- **Selected**: **Next.js (App Router) + TypeScript**
- **Rationale**: Next.js provides industry-standard server-side rendering, static generation, high performance, and rapid routing. It allows seamless integration with TypeScript and straightforward adoption of tokenized Vanilla CSS / CSS Modules for precise RTL layout mirroring.

### 3.2 Mobile Client: React Native + Expo + TypeScript
- **Selected**: **React Native + Expo (Managed Workflow) + TypeScript**
- **Rationale**: Expo enables rapid cross-platform mobile development targeting Android as the primary device while maintaining compatibility with iOS. The managed workflow minimizes native build complexity on the Windows development host while providing robust APIs for local storage, push notifications, and biometric authentication.

### 3.3 Database & ORM: PostgreSQL + Prisma
- **Selected**: **PostgreSQL + Prisma ORM**
- **Rationale**: PostgreSQL is the gold standard for relational integrity, transactional consistency (ACID), and exact decimal storage (`DECIMAL(14, 2)`) required for financial calculations. Prisma ORM delivers declarative schema modeling, automated type generation, and version-controlled database migrations (`prisma migrate`).

### 3.4 Version Control & Development Environment
- **Version Control**: Git on GitHub with a branch protection and PR workflow.
- **Development Environment**: Windows 11 with PowerShell 7, Node.js v20+ LTS, and Android Studio / Expo Go.

---

## 4. Architecture Option Evaluation: Backend Topology and Vercel Hobby

A critical architectural decision is whether the backend API should be integrated directly into Next.js App Router API route handlers (`apps/web/src/app/api`) or implemented as a standalone lightweight Node.js API service (e.g., Fastify in `apps/api`).

```mermaid
graph TD
    subgraph OptionA ["Option A: Integrated Next.js API on Vercel Hobby (SELECTED)"]
        WebA["Web Client (Next.js Pages)"]
        MobileA["Mobile Client (Expo App)"]
        VercelApp["Unified Next.js Application on Vercel Hobby (apps/web)"]
        RouteHandlers["Serverless Route Handlers (/api/*)"]
        PoolerA["Transaction Connection Pooler"]
        PGA[("Separate Managed PostgreSQL (Free Tier)")]

        WebA -->|Same-Origin Invocations| RouteHandlers
        MobileA -->|HTTPS REST| RouteHandlers
        VercelApp --- RouteHandlers
        RouteHandlers --> PoolerA
        PoolerA --> PGA
    end

    subgraph OptionB ["Option B: Standalone Fastify API on Separate Container Host (REJECTED)"]
        WebB["Web Client on Vercel Hobby"]
        MobileB["Mobile Client (Expo App)"]
        FastifyServer["Standalone Fastify Container (Render / Fly.io Free Tier)"]
        PGB[("Managed PostgreSQL")]

        WebB -->|Cross-Origin CORS HTTP| FastifyServer
        MobileB -->|HTTPS REST| FastifyServer
        FastifyServer --> PGB
    end
```

### Detailed Comparison Under Vercel Hobby Constraints

| Evaluation Dimension | Option A: Integrated Next.js API Routes (Selected) | Option B: Standalone Node.js API (Fastify) (Rejected) |
| :--- | :--- | :--- |
| **Hosting Compatibility** | **Native**: Deploys directly to Vercel Hobby with zero additional infrastructure or vendor accounts. | **Incompatible with Vercel**: Vercel Hobby does not host persistent Node.js daemon processes; requires a separate container host (e.g., Render/Fly.io). |
| **Operational Simplicity** | **High**: Single codebase, single deployment pipeline, unified environment variables, and same-origin cookies for web. | **Low**: Requires managing two distinct cloud hosts, cross-origin CORS configuration, and two separate build pipelines. |
| **Cold-Start Latency** | **Low to Moderate**: Next.js serverless route handlers on Vercel boot in 200–500ms; warm executions run in $<50$ms. | **Severe on Free Tiers**: Inactive free-tier containers on Render/Fly spin down completely and take 30–50 seconds to boot on first request. |
| **Database Connection Pooling** | **Requires Pooler**: Ephemeral serverless functions can exhaust direct PostgreSQL connections; requires a connection pooler (e.g., transaction pooler / PgBouncer). | **Managed in-memory**: Persistent container maintains a long-lived connection pool, but introduces multi-cloud latency between Vercel, Render, and DB. |
| **Vercel Execution Limits** | **Compliant**: Vercel Fluid Compute permits execution duration up to a 300-second ceiling on the Hobby plan (per official documentation, October 2026). Standard Life OS operations are engineered toward an internal non-guaranteed target of $<200$ms, operating comfortably within platform boundaries. | Not applicable on Vercel. |
| **Mobile Client Parity** | **High**: Expo mobile app calls standard REST endpoints at `https://<project>.vercel.app/api/*` using token-based authentication. | **High**: Symmetrical REST endpoints. |

### Decision
**Option A (Integrated Next.js API Route Handlers in `apps/web`) is selected.**  
It represents the simplest, most cohesive architecture compatible with Vercel Hobby. It completely eliminates the need for secondary container providers, avoids multi-origin CORS friction, and handles both web and mobile clients under a single deployment.

---

## 5. Monorepo Structure and Sharing Boundary

The repository is structured as a clean monorepo:

```
LifeOS/
├── apps/
│   ├── web/                    # Next.js Web Dashboard & Serverless API Routes (/api/*)
│   └── mobile/                 # React Native + Expo App (Android primary)
├── packages/
│   ├── contracts/              # Shared TypeScript DTOs, endpoint paths, error envelopes
│   ├── validation/             # Shared Zod validation schemas
│   ├── design-tokens/          # Shared semantic color tokens, typography scales, spacing
│   ├── database/               # Prisma schema, migrations, and shared Prisma client
│   └── config/                 # Shared ESLint, Prettier, and TypeScript configs
├── docs/                       # Specifications, requirements, ADRs, logs
└── .agents/                    # Agent guidance
```

### Sharing Boundaries
1. **Shared Packages**:
   - `packages/contracts`: Request/response shapes, HTTP route constants, and unified error envelopes.
   - `packages/validation`: Zod schemas validating API payloads and client form inputs.
   - `packages/design-tokens`: Platform-agnostic design tokens (light/dark colors, spacing, radii, typographic scales).
   - `packages/database`: Single source of truth for `schema.prisma`, Prisma migrations, and typed Prisma client.
2. **Platform-Specific Implementations**:
   - Web UI: Semantic HTML5, CSS Grid/Flexbox, and web gestures in `apps/web`.
   - Mobile UI: React Native primitives (`View`, `Text`, `Pressable`, `FlashList`) in `apps/mobile`.
   - Web-First Development: `apps/web` serves as the initial desktop reference implementation; `apps/mobile` proceeds in parallel once backend contracts in Phase 5 are validated.

---

### 6.1 Selected Managed Provider: Neon PostgreSQL
- **Provider Selection**: As approved for Phase 4, **Neon PostgreSQL** is selected as the managed database provider for Life OS. Neon provides native Vercel integration, zero-configuration branching, and integrated PgBouncer-based transaction connection pooling on its free tier.
- **Connection Architecture**:
  - **Runtime Pooled Connection (`DATABASE_URL`)**: Ephemeral Next.js serverless route handlers connect via Neon's pooled endpoint (`-pooler` in hostname) using the `@prisma/adapter-neon` serverless driver adapter (or WebSocket transport). This prevents connection exhaustion under concurrent serverless invocations.
  - **Direct Migration Connection (`DIRECT_URL` / `DATABASE_URL_UNPOOLED`)**: Prisma CLI commands (`prisma migrate deploy`, `prisma db push`) require a direct, unpooled connection supporting session-level advisory locks and DDL execution. In Prisma 7, this direct connection is configured in `prisma.config.ts`.
  - **Vercel Integration Mapping**: Neon's Vercel integration automatically exposes `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (unpooled direct). In the Life OS configuration, `prisma.config.ts` maps `DIRECT_URL` (or `DATABASE_URL_UNPOOLED`) for migrations, while runtime clients consume `DATABASE_URL`.
- **Prisma ORM v7 Configuration**:
  - The repository standardizes on Prisma ORM v7 (`@prisma/client@7.10.1`, `prisma@7.10.1`, `@prisma/adapter-neon@7.10.1`).
  - In Prisma 7, `url` and `directUrl` are removed from the `datasource` block in `schema.prisma`. Instead, `schema.prisma` specifies `provider = "postgresql"` and `output = "../src/generated/prisma"` with `provider = "prisma-client"`.
  - Prisma CLI connection parameters are declared in `prisma.config.ts` using `defineConfig`.
  - Runtime PrismaClient is instantiated using the `@prisma/adapter-neon` driver adapter (with `@prisma/adapter-pg` fallback for local Docker development).

### 6.2 Provider-Independent PostgreSQL Requirements & Local Fallback
Even with Neon selected, Life OS strictly maintains provider independence:
1. **PostgreSQL and Prisma Compatibility**: 100% standard PostgreSQL 15+ relational schema, data types, constraints, and index definitions.
2. **Serverless Connection Management and Pooling**: Pooled connection (`DATABASE_URL`) for serverless operations.
3. **Migration Connection Requirements**: Direct unpooled connection (`DIRECT_URL` / `DATABASE_URL_UNPOOLED`) for CLI migrations.
4. **Empirical Verification of Free-Tier Limits**: Monitored within free-tier storage and active compute boundaries.
5. **Data Export and Migration Portability**: Native `pg_dump` and `pg_restore` compatibility with zero proprietary vendor lock-in.
6. **Local PostgreSQL Development Fallback**: Production-identical local PostgreSQL container configuration via `docker-compose.yml` (PostgreSQL 16) is maintained for offline development, local integration testing, and disaster recovery.

---

## 7. Supported Currencies and Exact Financial Precision

### 7.1 Confirmed Day-One Currencies
Life OS natively supports three currencies from the first usable release:
1. **`USD`**: US Dollar ($)
2. **`EGP`**: Egyptian Pound (E£ / ج.م)
3. **`SYP`**: New Syrian Pound (LS / ل.س)

- **Confirmed Product Decision: New Syrian Pound Denomination Only**: Life OS exclusively records new financial transactions in the new Syrian pound denomination (`SYP`). Historical expenses using the old denomination, redenomination, conversion, import, or normalization logic for old values are strictly out of scope. Every `SYP` amount entered or stored is an amount in the new Syrian pound denomination; no fields, tables, UI controls, or configuration options for the old denomination exist.

### 7.2 Database Precision, Scale, and Scope Limitations
- **Data Type**: PostgreSQL `NUMERIC(14, 2)` / `DECIMAL(14, 2)` mapped to `Prisma.Decimal`.
- **Precision Scope**: Precision of 14 with scale of 2 supports monetary values up to `999,999,999,999.99`, or just under one trillion currency units. In the new Syrian pound denomination, amounts are normalized and standard; this capacity easily accommodates any realistic personal transaction or multi-decade savings target across `USD`, `EGP`, and new `SYP`, while guaranteeing exact 2-decimal precision for sub-units (cents/piastres/subunits).
- **Scope Limitations**: `NUMERIC(14, 2)` is tailored specifically for the three confirmed currencies. It does not natively support currencies requiring 3 decimal places of precision (such as Kuwaiti Dinar `KWD` or Bahraini Dinar `BHD`) or fractional micro-fee computations below 1 cent without a future database schema migration.
- **Prohibition of Floats**: Binary floating-point types (`FLOAT`, `REAL`, JavaScript `number`) are strictly prohibited in database storage and balance calculations.
- **Rounding Rules**: Arithmetic operations (averages, percentage allocations) utilize standard half-up (`ROUND_HALF_UP`) rounding.

### 7.3 Separation of Storage Precision and Currency Display Formatting
- **Storage vs. Display Separation**: The underlying database precision (`NUMERIC(14, 2)`) is strictly decoupled from client-facing display formatting:
  - `USD` and `EGP`: Formatted to 2 decimal places (cents and piastres).
  - `SYP`: Formatted with 0 decimal places for whole cash transactions (e.g., `SYP 250` or `٢٥٠ ل.س`), or 2 decimal places if fractional amounts are present. Display rounding applies `ROUND_HALF_UP` strictly at render time without altering stored values.
- **Zero Currency Conversion**: Life OS does not include currency conversion, synthetic exchange rates, or third-party rate scrapers.
- **Strict Currency Isolation**: Amounts in different currencies must **never** be added, subtracted, or compared as equivalent. Monthly cash flows, category budgets, and savings targets are tracked and calculated independently per currency.
- **Display Formatting**: All monetary values are rendered using locale-aware and currency-aware formatters (`Intl.NumberFormat`) with appropriate currency symbols.

---

## 8. Relational Associations and Task Engine Refinements

### 8.1 Explicit Relational Associations and Note Deletion Behavior
- **Explicit Foreign Keys**: Notes link to domain entities via explicit nullable foreign keys in the `Note` table (`taskId`, `projectId`, `goalId`, `habitDefinitionId`).
- **Non-Destructive Referential Integrity**: Foreign keys are configured with `ON DELETE SET NULL`. Deleting an associated parent entity (task, project, goal, or habit definition) will never cascade to delete notes.
- **Avoiding Silent Orphaning**: To prevent notes from becoming invisibly lost or confusing when their parent entity is deleted, the application layer captures detachment metadata (recording previous parent entity title and detachment timestamp) and transitions the note into the user's General Notes / Inbox collection with an informative status.
- **Service Layer Responsibility**: The future service layer (Phase 5) must capture detachment audit metadata transactionally before a parent entity is deleted or a note is unlinked. A raw database `SET NULL` operation alone cannot infer the former parent's title.

### 8.2 Schedule-Anchored Recurring Tasks
- **Recurrence Engine**: When a recurring task is marked `DONE`, the next instance is calculated based on its **schedule anchor** (e.g., an overdue weekly task scheduled for Monday that is completed on Wednesday generates the next instance for the following scheduled Monday).
- **Duplicate Prevention**: If an overdue task is completed, it advances to the next upcoming scheduled date, preventing a cascade of backlogged duplicate tasks for past intervals. A unique compound index on `(parentTaskId, dueDate)` prevents duplicate pending instances for the same schedule slot.

### 8.3 Authentication, Token Lifecycle, and Security Architecture
As approved for Phase 4:
1. **Password Hashing**: User passwords are encrypted using `bcrypt` with a work factor $\ge 12$. Inputs exceeding bcrypt's effective 72-byte UTF-8 limit are rejected before hashing to prevent silent truncation. Plaintext passwords are never logged or persisted.
2. **Short-Lived Access Tokens (JWT)**: Authenticated API calls require a cryptographically signed JWT access token (15-minute lifespan). The token is verified statelessly by route handlers on each request, validating `sub` (userId), `iss`, `aud`, `iat`, and `exp` claims.
3. **Persisted Refresh-Token Lifecycle**: Refresh tokens are high-entropy cryptographic random strings (32 bytes). Their cryptographic hashes (SHA-256), family identifiers, and expiry dates are persisted in PostgreSQL (`RefreshToken` table).
   - **Rotation**: Every successful refresh rotates the token, revoking the old refresh token and issuing a new access/refresh pair.
   - **Reuse Detection**: Presenting an already-revoked refresh token triggers automatic revocation of the entire token family, mitigating replay attacks.
   - **Revocation**: Logging out revokes active refresh credentials.
4. **Client Transport Differences**:
   - **Web Client**: Consumes access and refresh tokens via `HttpOnly`, `Secure` (production), `SameSite=Strict` cookies. Protected by Origin header validation on state-modifying requests.
   - **Mobile Client**: Transmits access token via `Authorization: Bearer <token>` header. Manages refresh tokens via native OS-backed secure storage (`expo-secure-store`) through an abstract token provider interface.
5. **Persistent Atomic Rate Limiting**: Authentication endpoints enforce persistent, atomic rate limiting backed by PostgreSQL (`rate_limits` table with key hashes and expiry timestamps) to prevent brute-force attacks across serverless instances without paid external cache services (Redis).

### 8.4 Dedicated Typed API Client Package (`packages/api-client`)
To guarantee end-to-end type safety between backend Route Handlers, web dashboard, and mobile client without duplicating HTTP client logic:
- A dedicated workspace package `packages/api-client` is established.
- Provides a lightweight, typed fetch abstraction that wraps `@lifeos/contracts` and `@lifeos/validation`.
- Accepts platform-specific authentication adapters (cookie-based for web, Bearer token provider for mobile).
- Handles standardized API error envelope parsing (`NFR-ERR-001`), network timeouts, and non-JSON server errors cleanly.

### 8.5 Domain CRUD Service Boundary (Strict Phase 5 Rule)
Phase 4 implements the complete relational schema, initial migration, database pooling, auth endpoints, health/version endpoints, and the API client.
All domain business logic, service layers, and CRUD route handlers for Habits, Finances, Tasks, Projects, Goals, Notes, and Data Export/Wipe are strictly deferred to **Phase 5**.

---

## 9. Exclusion of Inappropriate Architectures

### 9.1 Exclusion of AI Services and External LLMs
- **Superseded by ADR-0002 (2026-12-26)**: AI is permitted only inside Smart Capture; the exclusion below applies everywhere else.
- **Decision**: Zero AI services, machine learning models, or external LLM APIs will be included.
- **Justification**:
  1. *Cost*: External AI APIs incur unpredictable recurring usage fees, violating the zero-recurring-cost target.
  2. *Determinism*: Habit tracking, financial calculations, and schedule generation must be deterministic, reliable, and testable.
  3. *Privacy*: Personal habits, notes, and financial balances must never be sent to third-party AI providers for inference or training.

### 9.2 Exclusion of Microservices and Kubernetes
- **Decision**: No microservices and no Kubernetes.
- **Justification**: For a single-owner personal system, microservices introduce excessive network serialization, distributed state challenges, and operational friction without benefit. A clean, modular monolith with a single PostgreSQL database satisfies all performance and separation requirements.

### 9.3 Exclusion of Third-Party Analytics, Telemetry, and Tracking Services (FR-DATA-002)
- **Decision**: Life OS strictly excludes third-party analytics, behavioral tracking, advertising tracking, session-replay, and external telemetry/crash-reporting SDKs or services across all web, mobile, and backend packages.
- **Justification & Owner's Authoritative Decision**:
  1. *Cloud-Hosted Persistence*: Life OS utilizes cloud-hosted persistence (Vercel Hobby + Neon PostgreSQL) to provide synchronized multi-client access across web and mobile clients. Cloud database persistence is essential application infrastructure, not telemetry or tracking.
  2. *Permanent Architectural Constraint*: This restriction is a permanent project constraint. Third-party tracking or telemetry services must never be introduced in future phases as a default engineering, optimization, monitoring, or product-analytics choice.
  3. *Permitted Traffic*: Authentication and session-management requests, Life OS API calls, database pooling connections, essential security and operational logging under strict data minimization, approved infrastructure communication, and necessary static-resource requests (e.g., typography, UI assets) are explicitly permitted.
  4. *Prohibited Application Tracking*: Sending user behavior, product-usage events, analytics identifiers, advertising identifiers, session recordings, or diagnostic telemetry to third-party tracking/analytics services is strictly prohibited.
  5. *Provider-Side Logging Boundary*: Infrastructure-level logging performed by Vercel or Neon under their respective service agreements is treated as an operational infrastructure matter and does not constitute authorization to integrate application-level tracking.
  6. *Network Verification & Governance*: All outbound application requests must be reviewed and attributable to an approved, documented purpose. Any proposed new external endpoint or SDK must be reviewed against the permanent no-tracking policy before adoption. Web and mobile QA must inspect actual runtime network traffic, document unexpected destinations, and verify that prohibited tracking requests are absent.


---

## 10. Agent Design Skills vs. UI Component Libraries

- **Context**: The project references design skills from [https://github.com/emilkowalski/skills](https://github.com/emilkowalski/skills).
- **Evaluation & Installation (Phase 0.5)**: Evaluated 15 upstream skills; installed 12 into `.agents/skills/` under MIT license with verified SHA256 parity and clear web vs. mobile platform boundaries (see `docs/UI_SKILLS.md`).
- **Implementation (Phase 3)**: Shared design tokens (`packages/design-tokens`) and static UI prototypes applied these skills within strict platform boundaries (DOM/CSS for web; native components for mobile). Phase 3 is completed and verified.
- **Separation Rule**: UI components are implemented using native primitives for each platform, styled consistently via `packages/design-tokens`.

---

## 11. Status of Architectural Decisions

| Decision | Status | Resolution Details |
| :--- | :--- | :--- |
| **Hosting Target** | **Decided** | Vercel Hobby for Web & API; Neon PostgreSQL for managed DB; Local Docker fallback. |
| **API Topology** | **Decided** | Integrated Next.js App Router API Route Handlers in `apps/web/src/app/api`. |
| **Managed DB Provider** | **Decided** | **Neon PostgreSQL** with connection pooler (`DATABASE_URL`) and direct CLI connection (`DIRECT_URL`). |
| **Database ORM & Version**| **Decided** | **Prisma ORM v7** with `@prisma/adapter-neon` and `prisma.config.ts`. |
| **Authentication Strategy**| **Decided** | Short-lived signed JWT access tokens + rotated/revoked refresh token hashes in DB; `bcrypt` (cost $\ge 12$). |
| **Client Auth Transport** | **Decided** | Web: `HttpOnly`, `Secure`, `SameSite=Strict` cookies. Mobile: `Bearer` headers + `SecureStore`. |
| **API Client Boundary** | **Decided** | Dedicated workspace package `packages/api-client`. |
| **Domain Services Scope** | **Decided** | Relational schema in Phase 4; domain CRUD services and endpoints strictly in Phase 5. |
| **Supported Currencies** | **Decided** | `USD`, `EGP`, `SYP` (New Syrian Pound only) with strict isolation; no exchange-rate conversion. |
| **Monetary Precision** | **Decided** | PostgreSQL `DECIMAL(14, 2)` mapped to `Prisma.Decimal`; `ROUND_HALF_UP`; storage separated from display format. |
| **Note Relational Links** | **Decided** | Explicit nullable foreign keys (`taskId`, etc.) with `ON DELETE SET NULL`; parent context retention on detachment. |
| **Recurring Task Engine** | **Decided** | Schedule-anchored recurrence with `(parentTaskId, dueDate)` duplicate prevention. |
| **Tracking & Telemetry Policy (FR-DATA-002)** | **Decided** | Permanent prohibition of third-party analytics, telemetry, ad-tracking, session replay, and crash-reporting services; cloud persistence on Vercel + Neon approved. |
| **Monorepo Package Manager**| **Decided** | `pnpm` workspaces + `Turborepo`. |

---

## 12. Consequences of this Architecture

### Positive Consequences
- **Maximum Operational Simplicity**: Deploying Next.js Web and API together on Vercel Hobby requires zero secondary container services and eliminates cross-origin CORS overhead.
- **High Financial Integrity**: Exact `DECIMAL(14, 2)` precision and strict currency isolation prevent rounding drift and invalid cross-currency arithmetic across `USD`, `EGP`, and `SYP`.
- **True Cross-Platform Parity**: A single shared API and database ensures instant synchronization and uniform business rules between web and mobile.
- **Robust Security Baseline**: Stateless JWT speed paired with database-backed refresh revocation, atomic brute-force protection, and strict HttpOnly cookies.
- **Zero Cost with Independence**: Fully functional within verified cloud free tiers, with a zero-cost local Docker fallback if provider terms change.

### Negative Consequences / Trade-offs
- **Serverless Database Connection Management**: Requires mandatory connection pooler configuration to prevent connection exhaustion.
- **Serverless Execution Boundaries**: Background long-running tasks are constrained by serverless execution limits (configurable up to a 300-second platform ceiling on Vercel Hobby under Fluid Compute, per official documentation, October 2026). Standard Life OS transactional operations are engineered toward an internal non-guaranteed target of $\le 200$ms, operating comfortably within platform limits.
- **No Automatic Currency Conversion**: Users managing multi-currency accounts must view balances per currency rather than seeing a consolidated portfolio total.

