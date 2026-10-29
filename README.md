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

## 4. Current Status: Phase 4 Complete (Phase 5 Pending Approval)

> **Current Status: Phase 4 (Database Schema, Authentication, Connection Pooling, and Serverless API Foundation) is Complete.**
> - **Completed Phases**: Phase 0 (Requirements & Architecture), Phase 0.5 (UI Skills Evaluation), Phase 1 (Monorepo Scaffold), Phase 2 (Domain Contracts & Input Validation), Phase 3 (Shared Design System and UI Prototypes), and Phase 4 (Database Schema, Authentication, API Client, and Neon Migration).
> - **Verified Deliverables**: Prisma 7 schema and initial migration `0_init` deployed to Neon PostgreSQL; 19 tables, 29 foreign keys, 7 custom CHECK constraints, 51 indexes, and 8 `numeric(14,2)` monetary columns verified via live catalog audit (with one documented non-blocking column-default difference on `notes.tags`); runtime `@prisma/adapter-neon` connection pooling smoke test verified against Neon transaction pooler (5 concurrent workers across 10 rounds, 51 total operations, 0 errors); 238 automated tests passing (100% green); persistent local connection configuration in `packages/database/.env`.
> - **Next Phase**: Phase 5 (Core Backend Modules Implementation: Habits, Finances with `DECIMAL(14,2)` multi-currency isolation, Tasks, Projects, Goals, Notes, Data Export/Erasure) is pending human owner approval to begin implementation.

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

## 6. Development Prerequisites (Future Phases)

When Phase 1 begins, the following baseline tools will be required on the Windows development host:
- **Node.js**: LTS version (v20+ recommended)
- **Git**: Installed and configured
- **Package Manager**: pnpm (recommended) or npm
- **PostgreSQL**: Local Docker instance (`docker-compose.yml`) or managed development instance
- **Android Development**: Android Studio, Android SDK Platform-Tools, and Expo Go on testing device/emulator
- **Vercel CLI**: For deployment verification

---

## 7. License and Data Privacy

Life OS is personal, private software. All user data remains entirely under the owner's control. Third-party data telemetry, external AI tracking, and cloud vendor lock-in are strictly excluded by design.
