# LifeOS — Connected Architecture Audit

**Repository:** `EmadAlAbdAlNour/LifeOS`
**Baseline audited:** branch `main`, commit `f2a8c77ff2e59b8255c0b6f204ce6e1ecb14a3dd`
("feat(web): show editable finance category in capture review"), committed 2026-12-23T20:57:24-05:00
(2026-12-24 03:57 Africa/Cairo). 605 tracked files, ~14 MB checkout.
**Audit date:** 2026-12-26. **Type:** read-only audit and planning. No code was changed, no commits,
branches, or PRs were created, no migrations were run, and no production data was touched.
**Method:** direct inspection of source (Prisma schema and migrations, API route handlers and service
layer, shared contracts/validation/api-client, web screens, mobile screens, Smart Capture, tests, CI,
docs). Documentation was treated as claims to verify, not as evidence.
**Tests:** existing test suites were **not executed** in this audit; test counts below are static counts
of `it(`/`test(` declarations. Nothing in this document claims a test passed.

**Companion document:** `LIFEOS_CONNECTED_IMPLEMENTATION_PLAN.md` (phases, schema/API/UI changes,
prioritization, execution order, answers to the brief's 13 questions).

**AI policy applied throughout:** AI is permitted only inside Smart Capture. Every recommendation in
this audit and the companion plan is deterministic (explicit relationships, relational queries,
rule-based suggestions with stated reasons, aggregations, search indexing). No embeddings, vector
stores, LLM insights, AI planning, or AI relationship discovery are proposed anywhere.

---

## A. Executive Summary

### How connected is LifeOS today?

**The data model is more connected than the product feels.** The schema already contains a real,
optional, foreign-key relationship spine:

- `Task.projectId?` and `Task.goalId?` (independent of each other)
- `Project.goalId?`
- `Note.taskId? / projectId? / goalId? / habitDefinitionId?` (at most one parent, enforced by a SQL
  `CHECK` constraint)
- `HabitDefinition.replacementHabitId?`
- `FinanceCategory.parentCategoryId?`, `Transaction.categoryId` (mandatory), `Budget.categoryId`
- `ProjectMilestone` and `GoalMilestone` as owned children
- Task recurrence self-relation (`parentTaskId`)

Ownership of every link target is verified server-side on create and on change, in every service.
That is a genuinely solid foundation, and it means the "connected" evolution is mostly about
**surfacing and completing** relationships, not inventing a new architecture.

The product feels disconnected for four concrete reasons, all verified in code:

1. **Relationships are write-only on web and invisible on mobile.** Web forms can *set* links
   (task→project/goal selectors, project→goal selector, note→parent selectors), but almost nothing
   *shows* them back: the goal screen never lists its projects or tasks, the project screen shows
   task counts but no task list, no screen lists attached notes, and there are no detail pages at
   all except `/notes/[id]` (web) and `note/[id]` (mobile). On mobile there are **no relationship
   selectors at all** — `apps/mobile/src/lib/edit-forms.ts` drafts contain no relationship fields;
   relationships can only be created on web and are then mostly invisible on the phone.
2. **Two promised connections do not exist.** `Goal.metricType` includes `HABIT_CONSISTENCY`, but
   `HabitDefinition` has no `goalId`, so no habit can feed a goal; the metric silently falls back to
   milestones (`apps/web/src/lib/services/goals.service.ts:124-133`). `SavingsTarget` overlaps
   conceptually with `Goal` but has no link to it, and its `currentAmount` is a manually typed
   number disconnected from transactions.
3. **There is no organizing layer above modules.** No `LifeArea` model, field, DTO, or UI exists
   anywhere (grep-verified across apps, packages, docs, schema). The nearest proxies are a free-text
   `Goal.category` and cosmetic `Project.colorTag/iconTag`. There is likewise no inbox: an
   unconfirmed Smart Capture is discarded, and captured records are always created unlinked.
4. **Navigation does not follow relationships.** Global search covers only tasks/notes/projects
   (6 per type), excludes goals/habits/finances, and clicking a result opens the module list, not
   the record (`apps/web/src/app/api/search/route.ts`, `apps/web/src/components/shell/global-search.tsx`;
   mobile `apps/mobile/app/search.tsx` behaves the same except notes).

### Biggest product limitations

- No related-items experience anywhere; no detail routes for tasks/projects/goals/habits.
- Mobile relationship parity gap (above) — the brief's "same core capabilities on Web and Mobile"
  principle is currently violated for linking, and also for task priority/recurrence/checklist
  editing, habit schedule/replacement, goal milestone creation, note export, and finance CSV.
- Goal milestones are **write-once**: create-only API (`POST /api/goals/[id]/milestones`, no
  PATCH/DELETE) and display-only UI on both clients. A milestone can never be completed after
  creation, which also breaks milestone-fallback progress for `TASK_AGGREGATE`/`HABIT_CONSISTENCY`
  goals.
- Silent truncation: list UIs have no pagination controls; most lists and **all linking selectors**
  silently cap at the service default of 20 (tasks fetch 100). Data export requests `limit:10000`
  but `parsePagination` clamps to 100, so "complete export" silently caps at 100 records per module
  and excludes archived notes/habits (`apps/web/src/lib/services/data.service.ts:55-64` vs
  `base.service.ts:82`). Notes batch export has the same cap.
- Smart Capture creates orphans: no `projectId`/`goalId`/parent fields exist in the capture schema,
  multi-action captures do not link the items they create together, kind is not editable in review,
  and capture is reachable only from the home card on both clients.

### Biggest technical risks

1. **Ownership integrity is application-layer only.** No composite foreign keys exist; nothing at DB
   level prevents a task pointing at another user's project/goal. The service layer currently
   checks every link (verified), but every future relationship multiplies the number of places that
   must remember to check. One existing crack: recurrence completion looks up the parent template
   without `userId` (`apps/web/src/lib/services/tasks.service.ts:388,399-404`) — constrained in
   practice, but it breaks the otherwise uniform pattern.
2. **Invisible schema invariants.** The note single-parent rule, currency whitelist, and
   non-negative amount checks exist only as hand-written SQL in
   `packages/database/prisma/migrations/0_init/migration.sql`, not in `schema.prisma`. Regenerating
   a baseline from the schema would silently lose them. There is also schema↔migration drift
   (`HabitSchedule.targetDaysOfWeek` nullability, `Note.tags` nullability, `CaptureLearningVote.actionKind`
   default) and the committed generated Prisma client is **stale**: it contains 20 model files, missing
   the four `CaptureLearning*` models added 2026-12-23.
3. **Money precision leak on the dashboard.** Finance storage/transport is exemplary (Decimal(14,2),
   exact decimal strings, BigInt-cents arithmetic in `packages/contracts/src/common/money.ts`,
   cross-currency arithmetic throws). But `HomeDashboardService.getFinance` converts amounts with
   `Number(...)`, sums in floating point, and rounds to 1 decimal
   (`apps/web/src/lib/services/dashboard.service.ts:398-503`), and `HomeFinanceDto` exposes money as
   JS `number`. For large SYP amounts this can misstate the home finance card. Goal metric values
   have the same float treatment (`Decimal(14,2)` in DB, `number` in contracts/validation).
4. **Dangling and dead fields.** `Transaction.accountId?` is a UUID-shaped string with no `Account`
   model and no FK — accepted by validation, stored, never resolvable. `UserPreferences.timezone`
   is a dead column. `TaskDueDateChange.userId` has no FK to `User`.
5. **Documentation no longer describes the system.** Five documents prohibit AI outright
   (`AGENTS.md` §2.1, `README.md`, `docs/REQUIREMENTS.md` NFR-COST-003, `docs/ADR/0001` §9.1,
   `docs/PROJECT.md` §3.6) while Smart Capture's AI fallback is shipped and described in
   `docs/PROJECT.md` §1.3/§9; no ADR records the reversal. Groq (the preferred provider in code) is
   undocumented in `.env.example`. The roadmap says Phase 8 (offline) is "Not Started" while offline
   cache + write queue ship on both clients. Test counts, mobile tech claims (FlashList/MMKV),
   full-text search claims, and parity claims are likewise stale (details in §B/§F).
6. **Aggregation cost shape.** No DB `aggregate`/`groupBy` anywhere in web services; budgets,
   cash-flow, dashboard finance, goal/project progress, and habit trends load rows and sum in JS.
   Fine at current personal scale; the connected features in this plan (related items, area
   overviews, organization rules) must not copy this pattern unboundedly. The sidebar also refetches
   the entire dashboard payload on every navigation just for week bars
   (`apps/web/src/components/shell/sidebar.tsx:70-93`).

### Main opportunities

- **Surface what already exists** (related items, deep links, mobile selectors) before adding any
  schema. Most of the "connected" feeling is available with zero migrations.
- **Close the two broken promises** with two single optional FKs: `HabitDefinition.goalId?` and
  `SavingsTarget.goalId?`.
- **Add Life Areas as one optional FK per record** — the single highest-leverage organizing
  addition, and cheap precisely because the FK pattern is already established.
- **Make capture land connected**: optional project/goal/area pickers in capture review, and an
  inbox *view* over unprocessed records before considering an inbox table.
- **Deterministic organization assistance** is unusually feasible here because the data needed
  (unlinked records, overdue milestones, inactive goals) is already queryable with existing indexes
  plus a few new ones.

### What should NOT be built (explicit non-recommendations)

- **No generic polymorphic relationship table.** Every proposed relationship fits a direct FK or a
  typed junction table with full referential integrity. A polymorphic `links` table would sacrifice
  FK integrity and ownership enforcement for flexibility the product does not need.
- **No many-to-many goals for projects/tasks at this stage** (argued in §C): single-goal FKs match
  the progress-aggregation semantics; M:N would create double-counting and ambiguous ownership of
  progress. Revisit only on evidence (trigger criteria in the plan).
- **No Habit↔Project, Transaction↔Goal, Budget↔Goal/Project links** — weak semantics, high noise.
- **No customizable dashboard widgets now** — the curated home is already rich; fix its data
  correctness and duplication first.
- **No AI anywhere outside Smart Capture**, including no "smart" suggestions; Phase 6 rules must
  state their reason and be dismissible.

---

## B. Existing Feature Matrix

Status key: **Implemented** / **Partially Implemented** / **Missing** / **Needs Refactoring** /
**Not Recommended**. Evidence paths are repo-relative.

### B.1 Platform and architecture

| Capability | Status | Evidence |
|---|---|---|
| Monorepo pnpm + Turborepo | Implemented | `package.json`, `pnpm-workspace.yaml`, `turbo.json` |
| Web Next.js App Router + TS | Implemented | `apps/web` (Next 16.4.3, React 19.3 per `apps/web/package.json`); 13 page routes, all client components |
| Mobile Expo + React Native + TS | Implemented | `apps/mobile` (Expo ~58, RN 0.88.1, Expo Router); Android-primary, no iOS bundle id |
| Backend Next.js Route Handlers | Implemented | 49 route files / 78 handlers under `apps/web/src/app/api/**`; thin handlers → service layer `apps/web/src/lib/services/*.service.ts` |
| PostgreSQL + Prisma | Implemented | `packages/database/prisma/schema.prisma` (24 models, 479 lines), 6 migrations, Neon adapter + `PrismaPg` fallback in `packages/database/src/client.ts` |
| Shared contracts | Implemented | `packages/contracts/src/{auth,user,tasks,projects,goals,habits,finances,notes,home,review,common}`; no capture module |
| Shared Zod validation | Implemented | `packages/validation/src/**` mirrors contracts + `capture.ts`; all object schemas `.strip()` (mass-assignment safe) |
| Typed API client | Implemented | `packages/api-client/src/client.ts` (874 lines), envelope unwrapping, single-flight 401 refresh; **no capture HTTP namespace** |
| Design tokens, light/dark/system | Implemented | `packages/design-tokens/src/{themes,colors,spacing,typography,...}`; `ThemeMode = LIGHT\|DARK\|SYSTEM` both clients |
| Arabic/English, RTL/LTR | Implemented (with leaks) | `apps/web/src/lib/i18n/*`, `src/locales/{en,ar}.json` (1,078 lines each, parity-tested); mobile `src/lib/i18n.tsx`, dictionaries 1,188 lines, manual mirroring (`I18nManager.forceRTL(false)`), custom plural rules avoiding Hermes `Intl.PluralRules`. Small hardcoded-string leaks both clients; web first paint is LTR/English then flips (no pre-hydration script) |
| Auth (JWT + rotating refresh, bcrypt, rate limit, CSRF) | Implemented | `apps/web/src/lib/auth/*`; HS256 15-min access, 30-day hashed refresh with family reuse detection, HttpOnly SameSite=Strict cookies, Bearer for mobile |
| Ownership isolation | Implemented (app-layer) | `requireAuthenticatedUser` first line of 42/49 route files; services scope `where:{id,userId}`, 404 on foreign records; link targets verified on create/change in all services. No composite FKs (see risks) |
| Offline cache + write queue | Implemented | Mobile `apps/mobile/src/services/offline.ts` + wrapper; web `apps/web/src/lib/offline.ts`, `lib/api/index.ts`. Request-replay queue, last-write-wins, optimistic skeletons. Roadmap doc says "Not Started" — stale |
| CI | Implemented | `.github/workflows/ci.yml`: Postgres service → migrate deploy → DB integration tests → typecheck → lint → unit/route tests → web build → Playwright e2e → Android bundle export → APK build/publish; `db-backup.yml` daily encrypted backup. No coverage gate despite NFR-TEST-001 ≥90% |
| Tests | Partially Implemented | 108 test files, ~814 static declarations. Strong: ownership negative tests, finance precision/isolation, i18n parity/plurals/bidi. Gaps: API route tests mock Prisma; no tests for capture interpreter/interpret route/learning routes/review-save flow; no mobile component/e2e tests; no search-route test; coverage unenforced |
| Data export / account wipe | Partially Implemented | `GET /api/data/export`, `POST /api/data/wipe` exist, but export silently caps at 100/module and omits archived items and some collections (see risks) |
| Generated Prisma client freshness | Needs Refactoring | `packages/database/src/generated/prisma/models/` has 20 files; 4 `CaptureLearning*` models missing |
| Enum discipline | Needs Refactoring | Zero Prisma enums; all statuses/currencies are `String` + contracts const arrays + Zod; some invariants only in migration SQL |
| Documentation accuracy | Needs Refactoring | AI prohibition vs shipped Smart Capture (5 docs), Groq undocumented, Phase 8 stale, test counts stale, FlashList/MMKV claims false, full-text search claim false, parity claims stale |

### B.2 Domain modules

| Capability | Status | Evidence |
|---|---|---|
| Tasks (CRUD, priority, status, due date/time, checklist, recurrence, pin-for-today, due-date-change ledger) | Implemented | `Task`, `ChecklistItem`, `TaskDueDateChange` models; `apps/web/src/lib/services/tasks.service.ts`; recurrence spawn on complete |
| Task detail page / related items | Missing | No `/tasks/[id]` web or mobile; list + edit sheet only |
| Projects (CRUD, status incl. ARCHIVED/DROPPED + `droppedAt`, milestones, progress from task counts) | Implemented | `Project`, `ProjectMilestone`; `projects.service.ts` DTO carries `taskCounts`, `progressPercentage`, milestones — not task titles |
| Goals (NUMERIC / TASK_AGGREGATE / HABIT_CONSISTENCY metrics, milestones, velocity) | Partially Implemented | `Goal`, `GoalMilestone`; HABIT_CONSISTENCY has no habit link (falls back to milestones); goal milestones create-only; metric values float in contracts |
| Habits (positive/unwanted, replacement pairing, schedule, records, rolling trends, non-punitive model, medical disclaimer) | Implemented (web) / Partial (mobile) | `HabitDefinition/Schedule/Record`; mobile lacks schedule editor, replacement selector, pause/archive UI |
| Finances (categories+subcategories, transactions, budgets, savings targets, cash-flow, CSV in/out) | Implemented (web) / Partial (mobile) | `FinanceCategory/Transaction/Budget/SavingsTarget`; mobile lacks CSV UI, subcategory UI; category hierarchy invisible on web too (create sheet is name-only) |
| Finance exact decimals, USD/EGP/SYP-new, no conversion | Implemented (one leak) | Decimal(14,2) + decimal strings + BigInt cents + SQL currency CHECKs; dashboard float leak noted above; no exchange-rate code anywhere (grep-verified) |
| Accounts/wallets, transfers, recurring transactions | Missing | No `Account` model; `Transaction.accountId` dangling; type is INCOME\|EXPENSE only. (Not required by brief; decide accountId's fate — see plan) |
| Notes (markdown, tags, pin/archive, single-parent link, detached-parent audit, export) | Implemented (web) / Partial (mobile) | `Note` model + SQL single-parent CHECK + `detachedParent*` fields written on parent delete; mobile note editor has no link selectors, no detached notice, no export |
| Home dashboard (receipt, open tasks, overview rings, finance, projects, notes, streak, upcoming, week) | Implemented | Single endpoint `GET /api/home/dashboard` → `HomeDashboardService`; fixed composition, no customization; `upcoming` computed but unused by web page; sidebar refetches whole payload per navigation |
| Daily receipt / close-the-day | Implemented | `DayReceipt`, `receipt.service.ts`; close/reopen endpoints unused by web UI |
| Weekly review | Implemented | `GET /api/review/weekly`, `review.service.ts`/`review.logic.ts`; read-mostly; no week navigation in UI despite `?weekStart` |
| Smart Capture (deterministic parser → shared learning → AI fallback → multi-action review) | Implemented | Parser `packages/api-client/src/smart-capture.ts`; learning tables + `lib/capture/{learning,consensus}.ts`; AI `lib/capture/interpreter.ts` (Groq preferred, Vercel AI Gateway fallback, raw fetch, no AI SDK); review UI duplicated in web + mobile home |
| AI confinement to Smart Capture | Implemented (verified) | Grep for providers/endpoints/embeddings/LLM across apps/packages/scripts: all hits in `apps/web/src/lib/capture/interpreter.ts` only. No embeddings/vector search. Privacy note: on AI fallback, capture text + finance category names go to Groq/Vercel — the only outbound user-content flow |
| Global search | Partially Implemented | Tasks/notes/projects substring, 6/type, no deep link to record, goals/habits/finances excluded, no full-text index (docs claim FTS/GIN — false) |
| Life Areas | Missing | Zero hits repo-wide |
| Universal Inbox | Missing | No model/route/screen; unconfirmed captures discarded; `notes?unlinkedOnly=true` exists API-only, unused by UI |
| Related-items views | Missing | No reverse views anywhere despite list filters existing (e.g. `notes?projectId=`) |
| Calendar view | Missing | Dates exist on tasks/projects/goals/milestones; no calendar surface |
| Goal roadmap / project timeline | Missing | Data exists (links + milestones + dates); no such view |
| Rule-based organization assistance | Missing | No rules, no dismissals; weekly review's slipped/stalled signals are the nearest precedent |
| Customizable dashboard | Missing — **Not Recommended now** | Curated home is already dense; fix correctness/duplication first |
| Generic polymorphic linking | **Not Recommended** | Would break FK integrity/ownership model; see §D |
| Many-to-many goals (project/task) | **Not Recommended now** | See §C argument; revisit on evidence |
| AI outside Smart Capture (insights/planning/recommendations/embeddings) | **Not Recommended** (policy) | Brief §3 non-negotiable; also matches repo's original zero-cost/privacy stance |

### B.3 Web ↔ Mobile parity (relationship-relevant)

| Capability | Web | Mobile |
|---|---|---|
| Task→project/goal selectors | Yes (`tasks/page.tsx:658-681`) | **No** |
| Project→goal selector | Yes (`projects/page.tsx:539-553`) | **No** |
| Note→parent selectors | Yes, single-parent UI (`notes/[id]/page.tsx:295-314`) | **No** |
| Habit replacement selector | Yes | **No** |
| Finance category picker | Yes | Yes (only mobile linking UI) |
| Linked items displayed | Counts only; goal name not on task rows; linked goal not on project rows; parent name not on note rows | Project linked-task count only |
| Detail routes | Notes only | Notes only |
| Search | Topbar Ctrl/Cmd+K, 3 types, no deep link | `/search`, 3 types, notes deep-link only |
| Smart Capture | Home card | Home card (duplicated logic) |
| Offline | Cache + queue (ported) | Cache + queue + failed-write UI (led) |
| Extras | CSV, note export, `/download` | Biometric lock, notifications, profile screen |

---

## C. Relationship Audit

Reading guide: "DB" = schema relation; "API" = accepted/filterable/returned; "Web"/"Mobile" = can be
set and seen in UI. All existing FKs are optional unless stated; all link targets are
ownership-checked server-side on write.

| # | Relationship | Current implementation | Limitation | Recommended design | Priority |
|---|---|---|---|---|---|
| 1 | Tasks ↔ Projects | DB: `Task.projectId? → Project`, N:1, SetNull. API: create/PATCH + `?projectId` filter; project DTO has counts only. Web: selector + project name on rows. Mobile: count on project screen only | No task list on project; no mobile selector/display; no index on `Task.projectId` | Keep single FK. Add related-items (project → its tasks), mobile selector + row label, index `tasks(project_id)` | P1 |
| 2 | Tasks ↔ Goals | DB: `Task.goalId? → Goal`, N:1, SetNull, independent of project. API: create/PATCH + filter; TASK_AGGREGATE progress dedupes direct + via-project tasks. Web: selector, goal name not shown on rows. Mobile: none | Direct goal link invisible in home receipt (resolves goal via project only); inconsistency possible (`task.goalId ≠ task.project.goalId`) with no defined semantics; no index | Keep single FK. Define semantics: direct link wins for display; progress already dedupes. Show goal on task row/detail; mobile selector; index `tasks(goal_id)` | P1 |
| 3 | Projects ↔ Goals | DB: `Project.goalId? → Goal`, N:1, SetNull. API: create/PATCH + `?goalId`. Web: selector, not displayed on rows. Mobile: none | Goal screen never lists projects; mobile cannot set/see it | Keep single FK (see M:N argument below). Related items both ways; mobile selector; index `projects(goal_id)` | P1 |
| 4 | Habits ↔ Goals | **Does not exist.** No `goalId` on `HabitDefinition`; `HABIT_CONSISTENCY` metric falls back to milestones | A shipped metric type is unusable as designed; habit effort cannot contribute to a goal | Add `HabitDefinition.goalId? → Goal`, N:1, SetNull, ownership-checked; HABIT_CONSISTENCY aggregates linked habits' rolling consistency. Single goal per habit (a habit primarily serves one goal; notes can reference others) | **P1 (highest-value schema change)** |
| 5 | Habits ↔ Projects | Does not exist | — | **Do not add.** Habits are behaviors, projects are outcomes with end dates; linking creates stale associations when projects close. Goal link + notes cover the real need | Not Recommended |
| 6 | Notes ↔ Tasks | DB: `Note.taskId?`, SetNull, single-parent CHECK. API: full + filters + `unlinkedOnly`. Web: selector. Mobile: none | Task screen never lists its notes; mobile cannot link | Keep single-parent model. Reverse related list on task; mobile selector; detached-parent pattern already correct — keep | P1 |
| 7 | Notes ↔ Projects | As above (`projectId?`) | Project screen never lists notes; mobile cannot link | As above | P1 |
| 8 | Notes ↔ Goals | As above (`goalId?`) | Goal screen never lists notes; mobile cannot link | As above | P1 |
| 9 | Notes ↔ Habits | As above (`habitDefinitionId?`) | Habit screen never lists notes; mobile cannot link | As above | P1 |
| 10 | Notes ↔ multiple parents / note↔note | Forbidden by SQL CHECK + Zod superRefine; web UI enforces single-parent (API actually allows multiple parents — the DB CHECK is what stops it; verify error mapping) | A note genuinely about a project *and* its goal must choose | **Keep single-parent.** It is a deliberate, enforced design; tags + search cover cross-cutting notes. Revisit only if users repeatedly detach/reattach | Not Recommended (change) |
| 11 | Finances ↔ Projects | Does not exist. `Transaction` has category/currency + dangling `accountId` + free-text `paymentMethod` | Project cost ("what did this project cost me?") is unanswerable; common real need | Add `Transaction.projectId? → Project`, N:1, SetNull, ownership-checked; per-currency project spend summary (never cross-currency sums). Optional, settable in form + capture review | P2 |
| 12 | Finances ↔ Goals | Does not exist. `SavingsTarget` standalone, manual `currentAmount` | Savings goal and life goal are duplicate sources of truth | Add `SavingsTarget.goalId? → Goal`, N:1, SetNull. **Do not** add `Transaction.goalId` (noise; route through project/savings). Longer term, derive `currentAmount` from tagged transactions only if users ask | P1 (savings link) / Not Recommended (transaction link) |
| 13 | Budgets ↔ Projects/Goals | Does not exist | — | **Do not add.** Budgets are category×month×currency controls; project/goal budgeting duplicates savings targets | Not Recommended |
| 14 | All modules ↔ Life Areas | Does not exist in any layer | No life-level organization or filtering; `Goal.category` free text is the only proxy | New `LifeArea` model + single optional `areaId?` on Project, Goal, Task, HabitDefinition, Note (not Transaction/Budget/SavingsTarget initially — finance categories already organize money; revisit). Archive, don't delete. See §D | **P1** |
| 15 | Tasks ↔ Tasks (subtasks) | `parentTaskId` is recurrence-template only; checklist items are the decomposition mechanism | No true subtask tree | **Keep as is.** Checklist + project grouping cover decomposition without hierarchy complexity. Do not repurpose `parentTaskId` | Not Recommended (change) |
| 16 | Habits ↔ Habits (replacement) | `replacementHabitId?`, SetNull, ownership-checked; web selector + row display; mobile none | Self-replacement possible on update; no constraint target is POSITIVE | Keep; add self-link guard + mobile selector | P2 |
| 17 | Categories ↔ Categories | `parentCategoryId?`, SetNull, ownership-checked | Hierarchy invisible in both UIs; cycles beyond self-parent possible; duplicate names allowed (no unique) | Keep; add cycle guard, optional unique `(userId,type,parentCategoryId,name)` after dedupe check, subcategory UI or explicitly flatten | P2 |
| 18 | Milestones ↔ Tasks | Milestones are manual booleans, no task link | Milestone completion not derived from work | **Keep manual.** Optional later: milestone→task link only if roadmap view demands it | P3 / optional |
| 19 | Capture ↔ created records | Capture creates unlinked records; multi-action items not linked to each other; no persisted capture | Every capture starts life disconnected — the opposite of the product principle | Optional project/goal/area pickers in review (deterministic, user-chosen); when one capture creates a project + tasks, offer "link tasks to this project" checkbox. No AI-inferred linking | P1 |
| 20 | Tags across modules | Only `Note.tags String[]` (no index, no dedupe) | Cross-module tagging absent | **Defer.** Life Areas + search first; tags only if a concrete workflow needs them. If added later: typed junction tables, not arrays | P3 / defer |

### The single-goal question (brief §5B): is many-to-many genuinely needed?

**Recommendation: keep single-goal FKs on Project and Task. Do not introduce M:N now.**

Evidence and reasoning:

1. **Progress semantics depend on it.** `TASK_AGGREGATE` goal progress dedupes direct tasks and
   tasks via linked projects (`goals.service.ts:92-112`). With M:N, one task's completion would
   advance several goals, and "which goal did this work serve?" becomes unanswerable — progress
   percentages stop meaning anything precise, which matters in a product whose finance/habit math
   is deliberately exact.
2. **The escape hatch already exists.** A task can link directly to a goal *and* belong to a project
   linked to (possibly another) goal. The genuinely cross-cutting case is already expressible;
   what is missing is display semantics, not cardinality.
3. **No evidence of demand in the codebase.** No TODO, issue reference, doc requirement, or
   workaround (e.g. duplicate projects per goal) suggests single-goal is hurting. FR-PROJ/FR-GOAL
   requirements are satisfied by the current model on web.
4. **Cost is asymmetric.** M:N means junction tables, new contracts, selector redesign on two
   clients, progress redefinition, and migration of existing FKs — the largest possible change for
   the least evidenced need. The brief explicitly warns against relationships added to look
   connected.
5. **Trigger to revisit:** if, after related-items + Life Areas ship, real usage shows repeated
   detach/reattach of project↔goal or duplicate projects differing only by goal, introduce
   `ProjectGoal` junction with an `isPrimary` flag (primary drives progress; secondary is
   display-only). The plan specifies this contingency so it stays cheap.

The same logic applies to Life Areas (one area per record, not many) and habit→goal (one primary
goal). One primary organizing link + notes/tags/search for the rest is the minimalist pattern this
codebase already follows.

### Deletion and archival behavior (verified)

- Hard delete only; no `deletedAt`/`archivedAt` anywhere. Archival is a patchwork:
  `HabitDefinition.isArchived/isPaused`, `Note.isArchived/isPinned`, `Project.status`
  ARCHIVED/DROPPED + `droppedAt`, `Goal.status` ARCHIVED (no timestamp), `Task.status` CANCELLED +
  `completedAt`.
- Cascade map: User → everything owned. Project/Goal delete → tasks/notes SetNull, milestones
  Cascade. Task delete → checklist/due-date-changes/recurring instances Cascade, notes SetNull.
  Habit delete → schedule + **all records** Cascade (history destroyed), notes/replacement SetNull.
  FinanceCategory delete → Restrict if transactions/budgets reference it (409 in API).
- **Good pattern to preserve:** before deleting a task/project/goal/habit, services stamp attached
  notes with `detachedParentTitle/Type/At` and null the FK, so notes keep provenance. Web shows the
  detached notice; mobile does not.
- Gaps: deleting a habit destroys its record history with no archive-first nudge; recurring-series
  delete destroys all instances; no undo anywhere. Life Areas must archive-not-delete (plan §Phase 3).

### Account isolation (verified)

- Pattern is uniform and strong: auth first, `userId` never from body/query, Zod `.strip()`,
  `findFirst({id,userId})` → 404, link targets ownership-checked on create/change, nested children
  scoped via verified parent. Cross-user negative tests exist per domain (mocked DB).
- Exceptions/caveats: recurrence parent lookup unscoped (`tasks.service.ts:388`); check-then-write
  is not atomic (ownership not in write predicate); capture-learning tables are global by design
  (HMAC hashes, quorum ≥2/≥3, rate-limited); `capture/interpret` receives category names from the
  client rather than reading them server-side (no leak, but client-asserted); semantic checks
  missing (transaction type vs category type, budget on INCOME category, category cycles,
  habit self-replacement); web middleware checks cookie presence only and omits `/more` (API routes
  still verify JWT individually).

---

## D. Architecture Recommendations

### D.1 Relationship architecture: direct FKs, typed junctions only when earned

Keep the existing pattern. Every recommended relationship is a single optional FK with
`onDelete: SetNull`, ownership-checked in the service layer, exposed in contracts/validation/
api-client, and settable/visible on both clients:

| Change | Type | Why |
|---|---|---|
| `HabitDefinition.goalId?` | New FK | Makes `HABIT_CONSISTENCY` real |
| `SavingsTarget.goalId?` | New FK | Ends duplicate source of truth |
| `Transaction.projectId?` | New FK | Project cost visibility, per-currency |
| `LifeArea` + `areaId?` on Project/Goal/Task/HabitDefinition/Note | New model + 5 FKs | Life-level organization/filtering |
| Indexes on existing FK columns (`tasks.project_id`, `tasks.goal_id`, `projects.goal_id`, `habit_definitions.replacement_habit_id`, `finance_categories.parent_category_id`) | Indexes | Related-items queries must not scan |
| Resolve `Transaction.accountId` | Decision | Either introduce a real `Account` model or deprecate/remove the field; a dangling UUID is the worst of both |
| Composite ownership FKs (defense in depth) | Optional hardening | Add `@@unique([id, userId])` on linkable models and composite FKs `(projectId, userId) → Project(id, userId)` etc., so cross-account linking becomes impossible at DB level, not just app level. Prisma supports this via relation `fields: [projectId, userId]`. Recommend for new FKs immediately; retrofit existing ones in one migration if the team accepts the churn |

Explicitly rejected: generic polymorphic `links` table (no FK integrity, ownership checks become
per-type branching everywhere, deletion semantics get murky), M:N goals (see §C), tags-as-arrays
on more models (unindexed, undeduped — `Note.tags` already shows the limits).

### D.2 Life Areas model (summary; full spec in plan Phase 3)

- `LifeArea { id, userId, name, colorTag?, iconTag?, sortOrder, archivedAt?, createdAt, updatedAt }`,
  unique `(userId, name)` among non-archived (enforce in service + partial index via migration SQL
  if desired), index `(userId, archivedAt, sortOrder)`.
- One optional `areaId?` per record (Project, Goal, Task, HabitDefinition, Note), `SetNull` on
  area delete; archiving an area hides it from pickers/filters but never touches records.
- Display inheritance, not stored inheritance: a task with no area inside a project with an area
  *displays* the project's area (marked as inherited); filtering by area includes inherited tasks
  via join. Storing copied areaIds would create a second source of truth that drifts.
- Seed suggestions (Personal/Work/Health/Learning/Finance/Family/Business) as one-tap optional
  creation, never auto-created silently. Custom areas fully supported; areas are optional in every
  workflow — no form requires one.

### D.3 API structure

- Keep thin route handlers + service layer; it is working. New surface area:
  - `GET/POST /api/life-areas`, `GET/PATCH/DELETE /api/life-areas/[id]` (DELETE = archive by
    default; hard delete only when unreferenced or with explicit confirm, records SetNull).
  - `GET /api/{tasks,projects,goals,habits,notes}/[id]/related` — one aggregation per entity
    returning typed groups (e.g. goal → projects, tasks, habits, notes, savings targets) with
    counts and capped lists + `hasMore`. One endpoint per entity beats five list calls from the
    client and keeps ownership checks in one place. Alternatively extend detail DTOs; the separate
    endpoint is preferable because list DTOs must stay light.
  - Goal milestone `PATCH/DELETE /api/goals/[id]/milestones/[milestoneId]` (parity with projects) —
    this is a bug-fix-level gap, P0.
  - Search v2: add goals + habits (and optionally finance categories/savings targets), return
    deep-linkable results (`type`, `id`, plus client route hint), keep per-type caps. Deterministic
    substring first; add `pg_trgm` GIN indexes only if substring scans measurably hurt (personal
    scale: likely unnecessary; Arabic substring matching works with `ILIKE`, normalization of
    ة/ه, ي/ى, diacritics is a deterministic string-normalization decision, not an AI feature).
  - Inbox: start as filtered views over existing endpoints (`tasks?unprocessed=true` definition:
    no project, no goal, no due date, TODO; `notes?unlinkedOnly=true` already exists). Add a
    persisted `InboxItem` only if raw-text capture-to-inbox proves necessary (plan Phase 3 gives
    both designs and the decision rule).
  - Organization rules: `GET /api/organize/suggestions` returning rule id, reason string key,
    entity refs, and severity; `POST /api/organize/dismissals` persisting dismissals
    (`OrganizeDismissal { userId, ruleId, entityType, entityId, dismissedAt }`, unique composite).
    Pure deterministic queries; no background jobs.
- Fix list-filter validation: invalid query params currently fall back to unfiltered lists
  silently (tasks/goals/projects/notes/habits/records/transactions + exports). Return 400 like
  receipt/review do. Silent unfiltered results are a correctness and privacy-adjacent footgun once
  area/related filters exist.
- Pagination: keep offset `parsePagination` (default 20, max 100) but make clients actually page,
  and give selectors a dedicated lightweight options endpoint or `?limit=100&fields=id,name`
  pattern so linking options are never silently capped at 20. Exports must page internally until
  exhausted (or stream), never clamp silently.

### D.4 Shared contracts / validation / api-client

- New `life-areas` module in contracts + validation + api-client namespace, mirroring existing
  module shape (entity, Create/Update inputs, QueryFilter, DTO).
- Add `goalId` to habit + savings-target contracts/validation; `projectId` to transaction;
  `areaId` to the five area-bearing entities; related-items DTOs in each module or a `related`
  common module.
- Add a `capture` contracts module (today capture types live only in validation + api-client local
  parser) and capture HTTP methods in api-client, so web/mobile stop duplicating interpret/save
  orchestration. The duplicated capture state machine in `apps/web/src/components/home/smart-capture.tsx`
  and `apps/mobile/app/(tabs)/index.tsx` should become one shared hook/logic module with per-client
  rendering.
- Money: `HomeFinanceDto` amounts become decimal strings like everywhere else; dashboard sums via
  BigInt cents (`parseToCents`) or DB aggregate. Goal metric values: decimal strings in contracts,
  or explicitly document float tolerance — strings preferred for consistency.
- Validation hardening worth bundling: real calendar-date check (`2026-02-31` currently passes),
  IANA timezone check, bounded goal numeric values, max lengths/counts on note content/tags/
  checklist/milestones, dedupe `targetDaysOfWeek`, capture amount magnitude cap, consistent
  72-byte password rule.

### D.5 Frontend architecture (web + mobile)

- **Detail surfaces:** introduce detail routes (web `/tasks/[id]`, `/projects/[id]`, `/goals/[id]`,
  `/habits/[id]`; mobile equivalents) OR expandable detail sheets with a Related section. Routes
  are preferable: search deep links, related-item navigation, and shareable URLs all need them.
  Keep list+sheet for quick edit; detail page is for context. This is the single biggest UX unlock
  and it is mostly composition of existing data.
- **One RelatedItems component per client** (shared logic, native rendering): groups with counts,
  add-existing (searchable picker), remove-link (never deletes the record), create-in-context
  (prefilled link), empty states that collapse instead of showing five empty sections. Only show
  groups meaningful for the entity (matrix in plan Phase 2).
- **One EntityPicker component per client** for all linking selectors (search, paged options,
  recent first, clear option, RTL-safe). Replaces ad-hoc `<select>`s capped at 20.
- **Mobile parity is part of every phase**, not a later phase: selectors, related sections, area
  filter, search deep links ship in the same change as web, per the brief's parity principle.
  Mobile edit-forms (`src/lib/edit-forms.ts`) gain relationship fields; offline queue must handle
  link fields in optimistic skeletons (today optimistic DTOs omit them).
- **Home:** keep curated composition; fix float finance, remove sidebar full-dashboard refetch
  (dedicated lightweight week endpoint or reuse cached dashboard), render the already-computed
  `upcoming` or stop computing it, add area filter chip row only if it stays one row. No widget
  customization now.
- **i18n/theme:** every new string in both dictionaries both clients (parity tests exist — extend
  to cross-client key comparison); logical CSS properties / manual mirroring per platform pattern;
  tokens only, no hex literals; bidi isolation on user data in related lists and pickers.

### D.6 Performance, integrity, security posture for the new work

- Index every FK used by related/area/organize queries; cap related lists (e.g. 10/group + count);
  use `groupBy`/aggregate for counts and money sums instead of loading rows.
- Ownership: every new link field gets the existing findFirst({id,userId}) check + cross-user
  negative test; composite FKs where adopted make it structural.
- Deletion: unlink ≠ delete, everywhere, with copy that says so; area archive never cascades;
  habit delete should warn that record history is destroyed (or steer to archive).
- Migrations: additive only (new table, nullable FKs, indexes — `CREATE INDEX CONCURRENTLY` via
  migration SQL for large tables; personal scale makes this optional but harmless). No backfill
  required; existing records remain valid unlinked. Rollback = drop new columns/table (data loss
  limited to new links). Never run production migrations from this plan without the owner's
  explicit go-ahead per change.
- Privacy: organization rules and search are server-side deterministic queries over the user's own
  data; nothing new leaves the system. Smart Capture AI remains the only outbound flow; adding
  pickers to capture review must not send project/goal/area names to the AI provider unless the
  owner explicitly accepts that expansion — default: pickers are local UI over already-fetched
  lists, AI prompt unchanged.

---

## E. Product Experience Recommendations

1. **"Related" is a section, not a mode.** Every detail page answers "what is this connected to?"
   in one glance: goal → projects/tasks/habits/notes/savings; project → goal/tasks/milestones/
   notes/spend; habit → goal/notes/replacement; task → project/goal/checklist/notes; note →
   parent (with detached provenance when applicable). Empty groups collapse to a single quiet
   "Link…" affordance, not five empty boxes.
2. **Linking at the moment of creation.** Capture review and create sheets offer optional
   project/goal/area pickers, prefilled from context when created from a detail page ("New task"
   on a project page arrives already linked). Optional always; never a required field, never a
   blocking dialog.
3. **Areas as a lens, not a folder tree.** One area filter chip row on list screens + search;
   area overview page shows counts and recent activity per module. Records without an area are
   normal, not errors. No nested areas.
4. **Inbox as a triage queue, not another module.** One list mixing unprocessed captures/tasks/
   notes with three actions: convert/link, schedule, archive/done. Badge count only when >0.
   Manual capture (quick add) lands there too; Smart Capture can optionally save-to-inbox instead
   of forcing immediate classification.
5. **Search that lands on the record.** All entity types, grouped results, deep link to detail,
   recent records when query is empty. Deterministic ranking: exact-prefix > substring, then
   recency. Arabic normalization (diacritics, ة/ه, ي/ى) as a documented deterministic rule.
6. **Home stays a morning brief, not a control panel.** Today focus (receipt/open tasks/habit
   check-ins), upcoming deadlines, one finance snapshot per currency present (not only default
   currency — or explicitly label it), goals/projects progress, recent notes. Everything tappable
   to its record. Resist adding cards; the current 11-block composition is already at the limit —
   new connected value comes from links inside existing cards (e.g. task row shows project/goal/
   area; project card shows goal).
7. **Organization help that explains itself.** A single "Organize" surface (or section in weekly
   review) listing rule-based suggestions, each with its reason ("3 tasks have no project or
   goal", "Project X milestone overdue by 12 days"), one-tap fix or dismiss, never auto-applied,
   never notified. Cap the list; silence is a feature.
8. **Consistency over cleverness.** Same picker, same related-section layout, same empty-state
   language, same unlink semantics on web and mobile, Arabic RTL and English LTR, light and dark.
   The design-token system already supports this; the work is component discipline.

---

## F. Risks and Open Questions

### Risks if the plan is executed carelessly

| Risk | Mitigation in plan |
|---|---|
| Relationship sprawl → admin burden, empty sections everywhere | Only evidenced links (§C); collapsed empty states; areas optional; organize rules capped + dismissible |
| Progress double-counting via new links | Single primary goal semantics preserved; habit consistency defined as mean of linked habits; savings link display-only |
| Cross-account linking via a forgotten check | Uniform service pattern + negative tests per new field; composite FK option |
| Silent truncation hiding linked records | Selector paging fix in Phase 0/2; related endpoints return counts + hasMore |
| Migration invariants lost (SQL-only CHECKs) | Document them in schema comments / ADR; migration tests assert CHECKs exist (`packages/database/test/migration-sql.test.ts` precedent) |
| Mobile parity debt compounding | Parity is an acceptance criterion per phase, not a phase |
| AI scope creep via capture pickers | Pickers local-only; prompt unchanged; ADR records AI boundary |
| Dashboard/organize query cost growth | Aggregates + caps + indexes; no unbounded row loading |
| Docs drifting further | ADR-0002 for AI-in-capture + connected model; update AGENTS.md/README/REQUIREMENTS/ROADMAP in Phase 0 |

### Open questions for the owner (decisions, not blockers for Phase 0–2)

1. `Transaction.accountId`: real accounts/wallets feature, or remove the field?
2. Life Areas on finance records too, or finance stays category-organized? (Plan assumes the latter initially.)
3. Inbox: view-over-existing first (recommended), or persisted raw-capture inbox from the start?
4. Goal milestone completion: manual toggle (recommended) vs derived from linked tasks?
5. Arabic UI dialect unification (Levantine vs Egyptian) — pre-existing open item; new strings should follow whichever is chosen. Capture parser already leans Levantine/Syrian colloquial.
6. Should habit deletion steer to archive given record-history destruction?

### What could not be verified in this audit

- Runtime behavior of any kind: no code, tests, builds, or migrations were executed (read-only
  constraint). Test counts are static; CI status at HEAD was not checked live.
- Production data shape/volume, Neon/Vercel configuration, whether `GROQ_API_KEY` or
  `AI_GATEWAY_API_KEY` is actually configured in production, and whether the stale generated
  Prisma client affects the deployed build (CI regenerates it: `ci.yml` "Generate Prisma client"
  step — so production is likely fine; local checkouts are the risk).
- On-device mobile behavior (RTL mirroring, notifications, biometric lock) beyond source reading.
- Whether API note creation with multiple parents returns a clean 400 or a raw DB constraint 500
  (schema CHECK vs service validation interaction) — flagged for a test in Phase 0.
- GitHub-side state (open PRs/issues) beyond the local clone at `f2a8c77`.

---

## Appendix: Baseline facts

- Branch `main`, HEAD `f2a8c77ff2e59b8255c0b6f204ce6e1ecb14a3dd`, 2026-12-23T20:57:24-05:00.
- Schema: 24 models, 0 Prisma enums, 6 migrations (all additive; no destructive operations).
- API: 49 route files, 78 handlers. Web: 13 page routes. Mobile: 4 tabs + More stack (6) +
  note/profile/search.
- Tests: 108 files, ~814 static declarations (not executed). CI: verify + Android build + publish
  + daily DB backup.
- AI: confined to `apps/web/src/lib/capture/interpreter.ts`; deterministic parser in
  `packages/api-client/src/smart-capture.ts`; shared learning in 4 tables, HMAC-only.
- Currencies: USD/EGP/SYP (new Syrian pound only), Decimal(14,2), no conversion code.
