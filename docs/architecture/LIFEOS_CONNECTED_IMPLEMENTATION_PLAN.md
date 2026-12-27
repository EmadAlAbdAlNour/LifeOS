# LifeOS — Connected Implementation Plan

**Baseline:** `EmadAlAbdAlNour/LifeOS`, branch `main`, commit
`f2a8c77ff2e59b8255c0b6f204ce6e1ecb14a3dd` (2026-12-23). Audit date 2026-12-26.
**Companion:** `LIFEOS_CONNECTED_ARCHITECTURE_AUDIT.md` — evidence for every "current state" claim
below is in that document (§B feature matrix, §C relationship audit). This plan does not repeat the
evidence; it specifies the work.

**Hard rules for every phase**

- AI only inside Smart Capture. No LLM calls, embeddings, AI insights/planning/recommendations,
  or AI relationship discovery anywhere else. All assistance is deterministic, reason-stating,
  dismissible, and never auto-applies.
- Relationships optional; modules independently usable; no rigid hierarchy; no duplicate sources
  of truth; web/mobile parity is an acceptance criterion of each phase, not a later phase.
- Direct FKs (typed junction tables only if a future evidenced M:N appears). No generic
  polymorphic linking.
- Finance invariants untouched: USD/EGP/SYP (new Syrian pound only), `Decimal(14,2)`, exact
  decimal strings/BigInt cents, strict per-currency isolation, no conversion.
- Additive migrations only; existing records remain valid unlinked; no production migration or
  data change without the owner's explicit go-ahead for that change.
- Arabic RTL + English LTR, light/dark/system, design tokens only, both dictionaries updated in
  the same change.
- Tests are specified per phase; a phase is not done on the basis of unexecuted tests. The
  10 critical scenarios from the brief (§10) are mapped in §I.3.

**Priority key:** P0 critical foundation · P1 high value · P2 useful enhancement · P3 optional.

---

## Phase 0 — Connected Architecture Audit (this deliverable) + Foundation Fixes

**Objective:** Establish the verified starting point (done: companion audit) and remove the
correctness traps that would silently undermine every later phase.

**Scope:** No new features. Fixes, indexes, documentation truth, and test scaffolding only.

**Exact tasks**

1. Documentation truth pass (P0): ADR-0002 recording (a) AI permitted only inside Smart Capture,
   superseding the blanket prohibitions in `AGENTS.md` §2.1, `README.md`, `docs/REQUIREMENTS.md`,
   `docs/ADR/0001` §9.1, `docs/PROJECT.md` §3.6; (b) the connected relationship model decisions
   (single-goal FKs, single-parent notes, no polymorphic linking). Document Groq env vars in
   `.env.example`. Correct ROADMAP Phase 8 status, README/PROJECT test counts and mobile tech
   claims, search FTS claim.
2. Regenerate and commit the Prisma client so the four `CaptureLearning*` models exist locally;
   add a CI check that the committed client matches the schema (P0).
3. Goal milestone parity (P0): `PATCH/DELETE /api/goals/[id]/milestones/[milestoneId]`, api-client
   methods, web + mobile toggle/edit/delete UI. Expose `GoalMilestone.order` in contracts.
4. Export correctness (P0): data export and notes batch export page internally until exhausted;
   include archived notes/habits and missing collections (habit schedules, checklist items,
   day receipts, task due-date changes) or explicitly document exclusions in the payload.
5. Selector/list truncation (P0): clients page through lists (or fetch with explicit high limit +
   "showing X of Y"); linking selectors use paged/searchable options, never silent 20-cap.
6. Dashboard money correctness (P0): `HomeFinanceDto` amounts become decimal strings; sums via
   BigInt cents or DB aggregate; remove sidebar full-dashboard refetch (lightweight week data or
   shared cache); render or stop computing `upcoming`.
7. List-filter validation (P1): invalid query params → 400, not silent unfiltered list
   (tasks/goals/projects/notes/habits/records/transactions/exports); validate `currency` casts in
   budgets/savings; validate `home/snapshot` date.
8. Indexes on existing FK columns (P1): `tasks(project_id)`, `tasks(goal_id)`, `projects(goal_id)`,
   `habit_definitions(replacement_habit_id)`, `finance_categories(parent_category_id)`.
9. Integrity guards (P1): habit self-replacement rejected; category parent cycle rejected;
   transaction type vs category type checked; budget category must be EXPENSE; note multi-parent
   API attempt returns clean 400 (add test proving current behavior first).
10. Recurrence parent lookup scoped by `userId` (P1, `tasks.service.ts:388`).
11. Decide `Transaction.accountId` fate with owner (real Account model vs deprecate); record
    decision, execute removal later if chosen (P2 decision, execution Phase 1+).
12. Schema comments documenting SQL-only CHECK constraints (note single-parent, currency,
    non-negative amounts) so a baseline regeneration cannot silently lose them; migration test
    asserting their presence (P1).

**Files/modules affected:** `docs/**`, `AGENTS.md`, `README.md`, `.env.example`;
`packages/database/{prisma/schema.prisma,src/generated/**,test/**}`;
`apps/web/src/app/api/{goals,data,notes,home,finances}/**`;
`apps/web/src/lib/services/{goals,data,notes,dashboard,finances,habits,tasks}.service.ts`;
`apps/web/src/components/shell/sidebar.tsx`; list/selector code in web pages and mobile screens;
`packages/{contracts,validation,api-client}/src/{goals,home,finances}/**`.

**Database changes:** indexes only (task 8). No columns, no data migration. Backward compatible.
Rollback: drop indexes.

**API changes:** goal milestone PATCH/DELETE (new); export payload completeness; 400 on invalid
filters (behavior change — clients already send valid filters); dashboard finance field types
`number → string` (contract change, both clients updated in same release; mobile offline cache
must tolerate old cached payloads — version the cache key).

**Web changes:** milestone toggle UI, paged lists/selectors, sidebar fetch removal, finance string
formatting. **Mobile changes:** same, plus cache-key versioning.

**Dependencies:** none. **Risks:** dashboard DTO type change vs cached payloads (mitigate: cache
version bump); export size growth (personal scale, acceptable; stream if needed).

**Tests:** goal milestone CRUD + cross-user 404; export completeness with >100 seeded records
(integration DB); selector options beyond 20; dashboard finance exactness incl. large SYP amount;
invalid filter → 400; note multi-parent → 400; migration SQL CHECK presence; i18n parity for any
new strings; RTL/dark smoke on touched screens (Playwright theme-i18n suite).

**Acceptance / Definition of Done:** docs no longer contradict code on AI/offline/search;
generated client current + CI-guarded; goal milestones completable on web+mobile; export of a
>100-record account is complete; no list/selector silently truncates; home finance exact to the
cent in all three currencies; sidebar navigation issues no dashboard request.

---

## Phase 1 — Relationship Model

**Objective:** Add the three evidenced missing links and prepare the schema for Life Areas, without
touching existing relationship cardinality.

**Scope:** `HabitDefinition.goalId?`, `SavingsTarget.goalId?`, `Transaction.projectId?`;
HABIT_CONSISTENCY aggregation; contracts/validation/api-client; minimal set/display UI (full
related-items experience is Phase 2, but links must be settable and visible somewhere on both
clients in this phase — parity rule).

**Exact tasks**

1. Schema + migration (below).
2. Contracts: `goalId` on habit + savings-target types/inputs/filters; `projectId` on transaction
   types/inputs/filters; goal DTO gains linked-habit summary for HABIT_CONSISTENCY
   (`linkedHabits: {id,title,consistency7d,consistency30d}[]` or aggregate only — aggregate plus
   ids; Phase 2 related endpoint returns detail).
3. Validation: UUID-or-null fields mirroring existing link fields.
4. Services: ownership-check each new link target on create/update (existing pattern);
   `computeGoalProgress` HABIT_CONSISTENCY = mean of linked habits' rolling consistency
   (define window: 30d primary, matching habit trends; zero linked habits → fall back to
   milestones as today, and DTO flags `measurable` accordingly); project DTO gains per-currency
   spend summary (`spendByCurrency: {currency, expenseTotal, incomeTotal}[]`, decimal strings,
   DB aggregate, never cross-currency).
5. API: habit/savings/transaction create+PATCH accept new fields; list filters `?goalId` (habits,
   savings), `?projectId` (transactions).
6. Web UI: goal selector in habit sheet; goal selector in savings-target sheet; project selector
   in transaction sheet; goal name on habit rows; project name on transaction rows; goal screen
   shows habit-consistency source habits; project screen shows per-currency spend.
7. Mobile UI: identical selectors/displays (first mobile relationship selectors — build the
   reusable EntityPicker here, Phase 2 expands it); offline skeletons carry new fields.
8. Capture review: optional project picker for expense/income actions and goal picker for
   habit actions (local UI only; AI prompt unchanged; deterministic parser unchanged).
9. Composite-FK decision: if adopted, new FKs ship composite from day one
   (`@@unique([id,userId])` on Goal/Project + relation `fields:[goalId,userId]`); retrofitting
   existing FKs is a separate optional migration in this phase.

**Files/modules affected:** `packages/database/prisma/schema.prisma` + new migration;
`packages/{contracts,validation}/src/{habits,finances,goals,projects}/**`;
`packages/api-client/src/client.ts`;
`apps/web/src/lib/services/{habits,finances,goals,projects}.service.ts`;
web habits/finances/goals/projects pages + home smart-capture component;
mobile habits/finances/goals/projects screens + `src/lib/edit-forms.ts` + home capture.

**Database changes**

| Model | Change | Relation | Constraints/indexes |
|---|---|---|---|
| `HabitDefinition` | `goalId String? @map("goal_id")` | `goal Goal? … onDelete: SetNull`; `Goal.habits HabitDefinition[]` | `@@index([goalId])` |
| `SavingsTarget` | `goalId String? @map("goal_id")` | `goal Goal? … SetNull`; `Goal.savingsTargets SavingsTarget[]` | `@@index([goalId])` |
| `Transaction` | `projectId String? @map("project_id")` | `project Project? … SetNull`; `Project.transactions Transaction[]` | `@@index([projectId])`, consider `@@index([projectId, currency])` for spend summary |

Migration: additive nullable columns + FKs + indexes. No backfill (existing rows unlinked =
correct). Backward compatible: old clients ignore new fields. Rollback: drop columns (loses only
new links).

**API changes:** additive fields/filters only; goal/project DTO additions (additive).
**Web/Mobile changes:** as tasks 6–8.
**Dependencies:** Phase 0 (selector paging, milestone parity not strictly required but assumed).
**Risks:** HABIT_CONSISTENCY definition disputes (mitigate: document formula in contracts +
ADR-0002 addendum); project spend query cost (aggregate + index); capture picker scope creep
(keep optional, collapsed by default).

**Tests:** cross-user link attempts → 400 `INVALID_RELATIONSHIP` for all three fields (create +
update); unlink preserves both records; deleting goal/project SetNulls links, records survive;
HABIT_CONSISTENCY math (0/1/many habits, archived habit excluded); project spend per-currency
exactness incl. SYP large amounts, no cross-currency sum; migration applies on seeded DB with
existing data (integration); web+mobile selector e2e/logic tests; RTL/dark on touched sheets.

**Acceptance:** a habit can serve a goal and the goal's progress reflects it on both clients; a
savings target can belong to a goal; a transaction can belong to a project and project spend is
visible per currency; all links optional, removable, ownership-safe; existing data untouched.

---

## Phase 2 — Core Linking Experience

**Objective:** Make relationships visible, navigable, and manageable everywhere they exist —
including the ones that already existed before Phase 1.

**Scope:** Detail routes, related-items sections + endpoints, unified EntityPicker, mobile parity
for all pre-existing links (task→project/goal, project→goal, note→parent, habit→replacement),
search deep links (full search expansion is Phase 4; landing on the record is Phase 2).

**Exact tasks**

1. Detail routes web: `/tasks/[id]`, `/projects/[id]`, `/goals/[id]`, `/habits/[id]` (notes exists).
   Mobile: `task/[id]`, `project/[id]`, `goal/[id]`, `habit/[id]` (note exists). List row tap →
   detail; quick-edit sheet remains reachable from detail and via long-press/secondary action.
   `?focus=` deep-link mechanism retired in favor of real routes (keep param handling as redirect
   for old links/notifications).
2. Related endpoints: `GET /api/{tasks,projects,goals,habits}/[id]/related` (+ note parent is
   already on the note DTO; add parent summary object). Response: typed groups, each
   `{count, items: capped summaries, hasMore}`. Groups per entity:
   - Goal: projects, tasks (direct + via project, marked), habits, notes, savings targets, milestones.
   - Project: goal, tasks, milestones, notes, transactions summary (per currency) + recent transactions.
   - Habit: goal, replacement/replaces, notes, recent records summary.
   - Task: project, goal, checklist, notes, recurrence parent/instances summary.
   Caps: 10 items/group default, `?limit=` bounded 50. Ownership: parent verified first, all
   groups userId-scoped.
3. RelatedItems component (per client, shared logic): group headers with counts, item rows
   navigating to detail, add-existing via EntityPicker, remove-link action (copy: "Remove link —
   the record itself is not deleted"), create-in-context (opens create sheet prefilled with link),
   collapsed empty groups behind one "Link…" affordance.
4. EntityPicker component (per client): searchable, paged options (server search param or
   options endpoint), recent-first ordering, clear/none option, area/project/goal context label
   per option, RTL-safe, keyboard accessible on web. Replace all existing ad-hoc selectors.
5. Display links on rows: task row shows project + goal names; project row shows goal; note row
   shows parent name (or detached notice); habit row shows goal; transaction row shows project.
   Both clients.
6. Mobile parity for pre-existing links: task sheet project/goal selectors, project sheet goal
   selector, note editor parent selectors + detached notice, habit replacement selector; edit-forms
   drafts gain relationship fields; offline queue/skeletons carry them.
7. Search results deep-link to detail routes (both clients); note results use `/notes/[id]`.
8. Capture review: project/goal pickers for task actions; multi-action "link created tasks/notes
   to created project" checkbox when a project action is present; kind becomes editable in review
   (deterministic user correction, feeds existing learning contribution rules unchanged).
9. Shared capture orchestration: extract interpret/review/save state machine into shared logic
   (api-client or new `packages/capture-ui-logic` — prefer api-client subpath to avoid new package)
   consumed by both clients; add capture contracts module + api-client capture namespace.

**Files/modules affected:** new web page routes + mobile routes; `components/related/*`,
`components/entity-picker/*` (web), `src/components/related/*`, `src/components/entity-picker/*`
(mobile); `apps/web/src/app/api/{tasks,projects,goals,habits}/[id]/related/route.ts` + service
methods; contracts related DTOs; api-client related + capture methods; search components;
smart-capture components both clients; `apps/mobile/src/lib/edit-forms.ts`, offline wrapper.

**Database changes:** none (Phase 1 indexes suffice). If related queries profile slow, add
`notes(task_id/project_id/goal_id/habit_definition_id)` — already indexed. 
**API changes:** 4 related endpoints (new, additive); list endpoints gain `?search=` for picker
options where missing (projects/goals/habits).
**Web/Mobile changes:** as tasks 1–8, shipped together per entity.
**Dependencies:** Phase 0 (paging), Phase 1 (new links appear in related groups).
**Risks:** detail-route scope creep (detail = context + related + edit entry, not a second editor);
related endpoint payload growth (caps + counts); offline optimistic records linking to
not-yet-synced parents (picker excludes `pending-` ids or queues link update after create sync —
specify: exclude pending parents from pickers, show hint).

**Tests:** related endpoint ownership (foreign parent → 404; groups contain only own records);
counts match underlying lists; add/remove link round-trips on both clients; unlink never deletes;
create-in-context prefills link; picker search/paging beyond 20 options; search deep link lands on
record; capture multi-action linking; offline create-with-link syncs; RTL/dark/accessibility on
detail + picker (Playwright + axe; mobile logic tests for edit-forms).

**Acceptance:** from any goal/project/habit/task/note, its connections are visible and one tap
away on web and mobile; every pre-existing link is settable and visible on mobile; search lands on
records; capture can produce linked records.

---

## Phase 3 — Life Areas & Universal Inbox

**Objective:** One optional organizing lens above modules, and one triage queue for unprocessed
input — without forcing either into existing workflows.

### 3A. Life Areas

**Exact tasks**

1. Schema + migration (below). Contracts/validation/api-client `life-areas` module.
2. API: `GET/POST /api/life-areas`, `GET/PATCH/DELETE /api/life-areas/[id]`,
   `GET /api/life-areas/[id]/overview` (counts + recent items per module, capped, aggregate
   queries). DELETE archives by default (`archivedAt` set); `?hard=true` hard-deletes only with
   explicit confirm, records SetNull. List filters `?areaId=` on tasks/projects/goals/habits/notes
   (tasks filter includes inherited-via-project when `?includeInherited=true`, default true for
   area overview, false for strict list filter — document choice in contracts).
3. Seed suggestions: on first open of area management with zero areas, offer one-tap creation of
   Personal/Work/Health/Learning/Finance/Family/Business (localized names, user-editable after).
   Never auto-create.
4. UI both clients: area management (create/rename/color/icon/reorder/archive) in Settings or More;
   area picker in create/edit sheets for the five entity types (optional, collapsed);
   area filter chip row on list screens (All / each area / No area); area badge on rows/detail;
   area overview page/screen (counts, active goals/projects, today's tasks in area, recent notes,
   habit adherence in area — deterministic aggregates, capped).
5. Capture review: optional area picker (applies to created task/project/goal/habit/note actions).
6. Goal `category` free text: keep for compatibility; when user picks an area for a goal, do not
   auto-write category. Document category as legacy; consider deprecation after areas prove out
   (no data migration now).

**Database changes**

```prisma
model LifeArea {
  id         String    @id @default(uuid())
  userId     String    @map("user_id")
  name       String
  colorTag   String?   @map("color_tag")
  iconTag    String?   @map("icon_tag")
  sortOrder  Int       @default(0) @map("sort_order")
  archivedAt DateTime? @map("archived_at")
  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  tasks Task[]  projects Project[]  goals Goal[]
  habitDefinitions HabitDefinition[]  notes Note[]
  @@index([userId, archivedAt, sortOrder])
  @@map("life_areas")
}
```
Plus `areaId String? @map("area_id")` + `area LifeArea? @relation(..., onDelete: SetNull)` +
`@@index([areaId])` on `Task`, `Project`, `Goal`, `HabitDefinition`, `Note`.
Name uniqueness: service-enforced among non-archived areas per user (case-insensitive); optional
partial unique index via migration SQL. Migration additive, no backfill. Rollback: drop table +
columns (loses area assignments only).

**Decision recorded:** one area per record (not many); finance records excluded initially
(categories organize money; adding `Transaction.areaId` later is a trivial additive FK if wanted).

### 3B. Universal Inbox

**Design decision (recommended path): inbox as a view first, table only on evidence.**

Stage 1 (this phase, P2): Inbox screen/route aggregating existing unprocessed records:
- Tasks: `status=TODO`, no project, no goal, no due date (definition in contracts, one place).
- Notes: unlinked (`unlinkedOnly` exists) and not archived/pinned.
- Actions per item: link to project/goal/area (EntityPicker), schedule (due date), convert
  task↔note (create linked counterpart, archive/delete original only on confirm), complete/archive.
- Entry points: nav item with count badge (hidden at zero), quick-add "Inbox" capture (creates
  unlinked task or note by toggle), Smart Capture "Save to inbox" secondary action (creates
  unlinked records without classification pressure).
- API: `GET /api/inbox` aggregation (counts + capped mixed list, cursor by createdAt) or compose
  client-side from existing filtered lists — server aggregation preferred for count consistency.

Stage 2 (only if Stage 1 proves raw-text capture is needed, P3): persisted
`InboxItem { id, userId, rawText, source (MANUAL|SMART_CAPTURE), status (UNPROCESSED|PROCESSED|ARCHIVED), processedEntityType?, processedEntityId?, createdAt, processedAt? }`
with convert flow reusing capture review. Privacy note: raw text persistence is new stored user
content — requires explicit owner decision; Smart Capture learning tables deliberately store no
raw text, and the inbox must not become a backdoor around that.

**Files/modules affected:** schema + migration; `packages/{contracts,validation}/src/life-areas/**`
+ inbox DTOs; api-client namespaces; `apps/web/src/app/api/life-areas/**`, `api/inbox/route.ts`,
services `life-areas.service.ts`, `inbox.service.ts`; web settings/more + list pages + new
`/areas/[id]`, `/inbox` routes; mobile More stack + list screens + `areas/[id]`, `inbox` screens;
capture review both clients; locales both clients.

**Dependencies:** Phase 2 (EntityPicker, detail routes for overview navigation).
**Risks:** area sprawl (suggestions capped, archive easy, filter row scrollable); inherited-area
filter confusion (badge marks inherited; strict/inherited documented); inbox definition drift
(single contracts definition + tests).

**Tests:** area CRUD + archive preserves records + hard delete SetNulls; cross-user area link →
400; area filter incl. inherited tasks; overview counts match module lists; inbox definition
exactness (each exclusion criterion), convert/link/schedule/archive flows; badge count accuracy;
capture-to-inbox creates unlinked record; RTL/dark; offline area assignment sync.

**Acceptance:** user can create areas, assign records optionally on both clients, filter any list
by area, open an area overview; inbox shows exactly the unprocessed set and each item can be
processed in ≤2 taps; records without areas remain fully usable everywhere.

---

## Phase 4 — Unified Navigation & Search

**Objective:** Find anything, land on it, and move between connected records without returning to
list screens.

**Exact tasks**

1. Search v2 API: extend `GET /api/search` to goals, habits (title/desiredOutcome), savings
   targets, finance categories; keep tasks/notes/projects. Grouped response with per-type caps
   (6 default, `?perType=` bounded), `type/id/title/meta` + area/project/goal context labels.
   Deterministic ranking: prefix match first, then substring, then `updatedAt` desc. Minimum
   2 chars, query truncated 80 (existing guards). All queries userId-scoped.
2. Arabic-aware matching (deterministic): normalize both query and candidate fields for search
   comparison — strip diacritics/tatweel, fold ة→ه, ي→ى variants, Arabic-Indic digits→Latin.
   Implement as a shared pure function in contracts (unit-tested) applied in service layer;
   document rules. No external search service.
3. Indexes: substring `ILIKE` scans are acceptable at personal scale; add `pg_trgm` GIN indexes
   on title/name/content columns **only if** measured latency demands it (decision gate with
   `EXPLAIN` evidence, migration SQL). Do not add full-text infrastructure speculatively;
   correct the docs claim either way.
4. Recent records: `GET /api/search/recent` (or empty-query search response) returning recently
   updated records across types, capped 10, for the search surface's empty state.
5. Navigation: related-item rows, search results, dashboard cards, review items, inbox items all
   deep-link to detail routes (Phase 2). Breadcrumb/back behavior preserves context (return to
   originating detail, not list root). Area filter persists per list screen (local preference).
6. Cross-module filters: list screens gain consistent filter sets — status, area, project/goal
   where applicable, date range for tasks/transactions — with shared filter-bar component per
   client. Saved filters: defer (P3) unless usage demands.
7. Keyboard: web Ctrl/Cmd+K search (exists) gains grouped results + arrow navigation + Enter to
   record; quick-add shortcut opens capture from anywhere (not only home) — capture entry in
   shell/topbar web, FAB or header action mobile.

**Files/modules affected:** `apps/web/src/app/api/search/route.ts` (+ recent), search service
extraction `lib/services/search.service.ts`; contracts `common/search.ts` expansion + normalization
util; api-client search methods; web global-search/topbar/sidebar, mobile `app/search.tsx`;
filter bars on list screens both clients; locales.

**Database changes:** none initially; optional trigram indexes behind measurement gate.
**API changes:** search response gains types/groups (additive; old clients ignore unknown types —
verify mobile parser tolerance, version if needed).
**Dependencies:** Phase 2 detail routes; Phase 3 areas for context labels/filters.
**Risks:** search latency on note content substring (cap + index gate); normalization false
positives (unit tests with Arabic fixtures); response-shape compatibility with cached mobile
payloads.

**Tests:** search covers all types, ownership isolation (other user's records never returned),
ranking order fixtures, Arabic normalization fixtures (diacritics, ة/ه, digits), caps respected,
recent ordering, deep-link navigation e2e web + mobile logic tests, empty/loading states,
RTL rendering of grouped results.

**Acceptance:** any record type is findable from one search box on both clients and opens directly;
Arabic queries match sensibly with/without diacritics; capture is reachable from anywhere.

---

## Phase 5 — Unified Dashboard

**Objective:** Home as a truthful morning brief over the connected system — fixing correctness
before adding anything.

**Current state (verified):** single aggregation endpoint, fixed 11-block composition, finance in
default currency only with float math (fixed Phase 0), `upcoming` computed-unused on web, sidebar
refetch (fixed Phase 0), no customization.

**Exact tasks**

1. Daily Focus block: today's pinned/priority tasks + scheduled tasks + habit check-ins due +
   deadlines today (tasks/projects/goals/milestones), each row showing project/goal/area context
   and linking to detail. Consolidate existing receipt + openTasks presentation; do not add a
   twelfth block — merge.
2. Upcoming block: actually render the computed `upcoming` (14-day tasks/project/goal/milestone
   deadlines), grouped by day, capped, link to records. Remove motivational static card or fold
   quote into hero (frees grid space; owner decision).
3. Finance snapshot: per-currency mini-summaries for each currency with activity this month
   (income/expense/net, decimal strings), budget status for default currency; label currencies
   explicitly; never sum across currencies. Sparkline stays default-currency, labeled.
4. Goals/projects overview: active goals with progress + nearest milestone; active projects with
   progress + delayed milestone flag; area badge where set. Cap 3 each + "view all".
5. Notes/recent activity: recent notes (exists) + recently updated records across types (reuse
   Phase 4 recent endpoint data inside dashboard payload to avoid second request).
6. Inbox + organize counts: single quiet line/card only when non-zero ("5 in inbox · 3 organize
   suggestions"), linking to those surfaces. Zero = absent, not empty card.
7. Payload discipline: one dashboard request remains the rule; every block capped; aggregates in
   DB; `HomeDashboardDto` versioned if shape changes break cached payloads.
8. Preferences: allow hiding/showing blocks via simple settings toggles stored in
   `UserPreferences` (new `homeBlocks Json?` or boolean columns — Json with Zod-validated keys).
   This is the ceiling of customization; **no drag-and-drop widget system** (Not Recommended).

**Files/modules affected:** `apps/web/src/lib/services/dashboard.service.ts`,
`packages/contracts/src/home/dtos.ts`, web home page + styles, mobile home screen, settings
screens (block toggles), `UserPreferences` schema if toggles stored server-side.

**Database changes:** optional `UserPreferences.homeBlocks Json?` additive column.
**API changes:** dashboard DTO evolution (additive fields; finance strings from Phase 0).
**Dependencies:** Phases 1–4 (links, areas, inbox, recent). Can start after Phase 2 with reduced
scope if sequencing pressure demands.
**Risks:** dashboard bloat (hard cap: no net new blocks without removing/merging one); payload
growth (caps + aggregate queries + measure response size); preference sync conflicts web/mobile
(server-stored, last-write-wins acceptable).

**Tests:** dashboard figures reconcile with underlying records (seeded integration test: tasks,
habits, goals, projects, finance in 3 currencies); per-currency isolation; block hide/show
persists across clients; empty-account dashboard renders clean empty states; RTL/dark; payload
size budget assertion.

**Acceptance:** home answers "what matters today, what's coming, how are goals/projects/money"
with exact figures, every item tappable to its record, one request, no clutter growth.

---

## Phase 6 — Rule-Based Organization Assistance

**Objective:** Deterministic, explainable, dismissible help keeping the system organized. No AI,
no notifications, no auto-changes. Ship only if it stays quiet and useful — the brief explicitly
allows not adding it; the gate is: rules must produce short, actionable lists on real data.

**Rules (initial set, each with reason key + fix action)**

| Rule id | Condition | Suggested fix |
|---|---|---|
| `task-no-context` | Open task, no project/goal/area, older than 7 days | Link or schedule or archive |
| `project-no-goal` | Active project, no goal, has ≥3 tasks | Link a goal (or dismiss — standalone projects are legitimate) |
| `goal-no-support` | Active goal, no linked project/task/habit/savings | Link supporting record or archive goal |
| `habit-no-goal` | Active habit, no goal (only if user uses habit-goal links at all) | Link a goal |
| `note-unlinked-old` | Unlinked note, not pinned, older than 30 days | Link, tag, or archive |
| `record-no-area` | Project/goal without area (only if user has ≥1 area) | Assign area |
| `inbox-stale` | Inbox items older than 7 days (count only) | Open inbox |
| `milestone-overdue` | Incomplete milestone past target date | Complete, reschedule, or delete |
| `goal-inactive` | Active goal, no progress change / no linked activity in 30 days | Review, adjust, or archive |
| `possible-duplicate` | Same normalized title + type, both active (tasks/projects/goals/notes; deterministic normalization from Phase 4) | Open both, merge manually (no auto-merge) |
| `category-duplicate-name` | Finance categories same normalized name+type | Rename/merge manually |
| `savings-stale` | Savings target `currentAmount` unchanged 60 days, target date approaching | Update amount or link goal |

Rules are conditional on feature adoption (e.g. no area rules if no areas) to avoid nagging users
who don't use a feature. Cap total suggestions (e.g. 20), group by rule, order by severity then age.

**Exact tasks**

1. `GET /api/organize/suggestions` — deterministic queries, aggregate counts first, capped items;
   response `{ruleId, reasonKey, reasonParams, entityType, entityId, title, ageDays}[]` +
   per-rule counts. Reason strings localized client-side from keys (server never sends prose).
2. Dismissals: `OrganizeDismissal` table + `POST /api/organize/dismissals`
   `{ruleId, entityType, entityId}` and `DELETE` to undismiss; dismissed items excluded;
   dismissal of a rule for an entity is permanent until entity materially changes (updatedAt
   after dismissal re-surfaces once — specify and test).
3. UI: Organize section inside Weekly Review (preferred — existing reflective surface) and/or
   standalone `/organize` + mobile More entry; home shows count line only (Phase 5). Each item:
   reason, open record, quick-fix picker where applicable, dismiss. No badges beyond home count,
   no push notifications.
4. Duplicate detection: normalized-title equality only (Phase 4 normalization), same entity type,
   both non-archived; present pairs, never merge automatically.

**Database changes:** `OrganizeDismissal { id, userId, ruleId, entityType, entityId, dismissedAt }`,
`@@unique([userId, ruleId, entityType, entityId])`, index `(userId, ruleId)`. No FK to entity
(polymorphic reference is acceptable here because it is a dismissal record, not a domain link —
orphaned dismissals are harmless and prunable; document this exception explicitly).
**API changes:** 2 endpoints. **Web/Mobile:** organize surface + quick-fix pickers (reuse Phase 2).
**Dependencies:** Phases 1–3 (links/areas/inbox exist to suggest), Phase 4 normalization.
**Risks:** noise → feature disabled by user (mitigate: adoption-conditional rules, caps,
dismissals, quiet placement); query cost (counts via aggregate, items capped, indexes from
earlier phases); duplicate false positives (exact normalized match only).

**Tests:** each rule fires/doesn't fire on seeded fixtures incl. adoption conditions; dismissal
excludes and re-surfaces per spec; cross-user isolation; counts cap; reason keys exist in both
dictionaries both clients; no suggestion auto-mutates anything (assert record unchanged after
fetch/dismiss).

**Acceptance:** suggestions are few, true, explainable in one line, fixable in ≤2 taps, dismissible
permanently; a well-organized account sees an empty state, not manufactured work.
**Kill criterion:** if real-data suggestion volume is high and dismissal rate >80%, remove rules
rather than tune endlessly.

---

## Phase 7 — Advanced Views

**Objective:** Perspectives over connected data that solve real problems — each gated on the
underlying links existing and being used.

**Evaluate/build in this order**

1. **Calendar (P2):** month/week view of task due dates, project/goal target dates, milestones,
   habit schedule dots. Read-only first; tap → detail; create-on-day second. Deterministic date
   logic with existing timezone handling (`weekStartsOn` preference honored). Both clients.
   API: `GET /api/calendar?from&to` capped range aggregation.
2. **Goal Roadmap (P2):** per-goal timeline: milestones, linked projects with progress, linked
   habits with consistency, savings progress, target date. Mostly composition of Phase 2 related
   data + dates. No new schema.
3. **Project Timeline (P3):** milestones + tasks by due date for one project. Composition only.
4. **Life Areas Overview (done in Phase 3;** extend with per-area finance only if
   `Transaction.areaId` is ever added).
5. **Financial Overview (exists in substance:** cash-flow, budgets, savings on finances screen;
   add per-project spend rollup from Phase 1 and savings-by-goal grouping; no new dashboard).
6. **Customizable Dashboard: Not Recommended** beyond Phase 5 block toggles. Revisit only on
   explicit user demand after connected home proves insufficient.

**Files/modules affected:** new calendar routes/screens both clients; goal/project detail
extensions; `api/calendar` endpoint + contracts; locales.
**Database changes:** none. **Dependencies:** Phases 1–3; calendar needs due-date data quality
(Phase 6 stale rules help).
**Risks:** calendar scope creep (recurrence expansion must reuse existing recurrence logic,
bounded range); timeline visual complexity in RTL (test both directions, charts forced LTR where
existing pattern does so).
**Tests:** calendar range correctness incl. timezone boundaries and week-start preference;
roadmap figures reconcile with related endpoint; empty states; RTL/dark.
**Acceptance:** each view answers its question in one screen and every element navigates to its
record; no view exists for visual completeness alone.

---

## G. Prioritization

| Priority | Items | Depends on |
|---|---|---|
| **P0** | Docs truth + ADR-0002; Prisma client regeneration + CI guard; goal milestone CRUD parity; export completeness; selector/list truncation fix; dashboard finance exactness + sidebar refetch removal | — |
| **P1** | Habit→goal FK + HABIT_CONSISTENCY; savings→goal FK; related-items endpoints + detail routes + EntityPicker; mobile parity for all links; Life Areas model + assignment/filter/overview; capture review linking; search deep links; FK indexes; invalid-filter 400s; integrity guards | P0 |
| **P2** | Transaction→project FK + project spend; inbox view; search v2 (all types, Arabic normalization, recent); capture-from-anywhere; dashboard consolidation + per-currency snapshot + block toggles; organize rules + dismissals; calendar; goal roadmap | P1 (inbox/organize need areas/links; dashboard needs 1–4 for full scope) |
| **P3** | Persisted inbox table (only on evidence); project timeline; saved filters; tags across modules; milestone↔task links; M:N goals with primary flag (only on evidence); customizable dashboard (not recommended) | P2 + usage evidence |

Dependency chain in one line:
`P0 fixes → Phase 1 links → Phase 2 surfacing/parity → Phase 3 areas+inbox → Phase 4 search/nav → Phase 5 home → Phase 6 organize → Phase 7 views`.
Phases 4 and 5 can swap if home correctness matters more than findability; Phase 6 must not precede
Phase 3 (nothing to organize into); Phase 7 views must not precede the links they visualize.

## H. Recommended Execution Order (technically justified)

1. **Phase 0** — cheapest, removes silent-data-loss traps (export/truncation) and the write-once
   milestone bug before new features build on them. Docs truth prevents future agents (human or
   AI) from "fixing" Smart Capture back out of existence.
2. **Phase 1** — three additive FKs; smallest schema change with product-visible payoff; establishes
   the EntityPicker and mobile-selector pattern everything else reuses.
3. **Phase 2** — the connected *feeling* lives here; mostly composition of existing data. Detail
   routes unlock search deep links, dashboard navigation, and area overview targets.
4. **Phase 3** — areas need pickers/detail/filter patterns from Phase 2; inbox needs link actions
   to process into.
5. **Phase 4** — search expansion is only valuable once results can land on detail pages.
6. **Phase 5** — home consolidation consumes links/areas/inbox/recent; doing it earlier means
   redoing it.
7. **Phase 6** — rules suggest using features that must already exist and be adopted.
8. **Phase 7** — views over mature connected data; each individually gated.

Each phase ships web+mobile together, behind no feature flag infrastructure (none exists; additive
changes make flags unnecessary), with migrations applied only on owner approval per release.

## I. Testing Strategy (brief §10 mapping)

### I.1 Per-phase tests
Specified in each phase above: unit (progress math, normalization, inbox definition, rule
conditions), API integration (ownership, related counts, search ranking, organize dismissals),
DB integration (migrations on seeded data, CHECK constraints, SetNull/Cascade behavior),
authorization (cross-user link/read attempts per new field/endpoint), migration (additive apply +
rollback rehearsal on disposable DB via existing safety guard), web component/e2e (Playwright:
detail, picker, related, search, calendar; axe accessibility), mobile logic tests (edit-forms,
offline queue with links, i18n/plural), RTL/LTR + light/dark (existing theme-i18n e2e extended to
new screens; dictionary parity both clients), regression (existing ~814 declarations must stay
green in CI; capture parser/learning suites untouched by picker additions).

### I.2 Known test gaps to close along the way
Capture interpreter + interpret/learning routes (mock provider), search route, mobile UI rendering
(at minimum picker/detail logic), coverage gate decision (enforce NFR-TEST-001 or amend the
requirement — do not leave it fictional).

### I.3 The brief's 10 critical scenarios → where covered
1. Cannot link another user's records → Phase 1/3 cross-user tests per FK; Phase 2 related 404s.
2. Removing a relationship deletes neither record → Phase 2 unlink tests; Phase 3 area archive.
3. Deleting a record leaves no invalid relationships → FK SetNull/Cascade integration tests;
   note detached-parent assertions (existing) extended to new links.
4. Archiving a Life Area erases nothing → Phase 3 tests.
5. Unlinked records fully usable → every phase acceptance; inbox/organize never block.
6. Existing records work after migrations → additive-only migrations + seeded integration tests.
7. Dashboard summaries match underlying records → Phase 5 reconciliation test.
8. Web/Mobile consistent → parity acceptance per phase; shared contracts/api-client; dictionary parity.
9. Exact decimal precision → Phase 0 dashboard fix + Phase 1 spend tests; money suites existing.
10. Currencies strictly isolated → per-currency summaries everywhere; no cross-currency code path;
    existing isolation tests + new project-spend/dashboard cases.

## J. Definition of Done (program level)

The connected evolution is done when: every relationship in audit §C marked P1/P2 is settable,
visible, removable, and navigable on web and mobile; Life Areas filter and overview work; inbox
triage works; search finds all types and lands on records; home figures are exact and tappable;
organize suggestions are quiet, true, and dismissible; and the full test suite + CI (typecheck,
lint, unit/route, DB integration, Playwright, Android export) passes on the final commit — with
pass/fail reported from actual execution, never assumed.

---

## K. Answers to the Brief's 13 Questions (§13)

1. **How connected is LifeOS today?** Data model: substantially (task/project/goal/note/habit/
   finance FK spine, ownership-checked). Product experience: weakly — links are write-only on web,
   invisible/unsettable on mobile, no detail pages, no related views, search doesn't land on
   records. See audit §A/§C.
2. **Which relationships already exist?** Task→Project, Task→Goal, Project→Goal,
   Note→Task/Project/Goal/Habit (single parent), Habit→ReplacementHabit, Category→ParentCategory,
   Transaction/Budget→Category, milestones as owned children, task recurrence. All optional except
   transaction/budget category.
3. **Which are missing or poorly designed?** Missing: Habit→Goal (breaks HABIT_CONSISTENCY),
   SavingsTarget→Goal, Transaction→Project, everything→Life Areas, inbox. Poorly designed:
   goal milestones write-once, dangling `Transaction.accountId`, dashboard float money, silent
   truncation of lists/selectors/exports, search coverage/deep links.
4. **Ideal connected architecture?** Existing FK pattern completed, not replaced: single optional
   FKs, SetNull deletion, ownership checks (+ optional composite FKs), related-items aggregation
   endpoints, one picker component, detail routes, areas as one optional FK per record. No
   polymorphic linking, no M:N goals, no AI outside capture.
5. **How should the user move between modules?** Detail pages with related sections, search that
   lands on records, dashboard/review/inbox items deep-linking, area filter as lens, capture from
   anywhere. Back navigation returns to originating context.
6. **How should Life Areas work?** Optional single area per project/goal/task/habit/note;
   custom + suggested set; archive-not-delete; filter chips; overview page; display inheritance
   task←project; never required. Finance excluded initially.
7. **How should the Universal Inbox work?** View over unprocessed tasks/notes first (zero schema),
   triage actions link/schedule/convert/archive, capture can save-to-inbox; persisted raw-text
   inbox only if evidence demands it (privacy decision).
8. **What should Home display?** Consolidated daily focus, real upcoming, per-currency finance,
   goals/projects progress, recent notes/activity, quiet inbox/organize counts — capped, exact,
   tappable, one request, block toggles as the customization ceiling.
9. **Organization assistance without AI?** Deterministic rules with stated reasons, adoption-
   conditional, capped, dismissible, placed in weekly review, never auto-applying, never
   notifying. Duplicate detection by normalized-title equality only.
10. **What first?** Phase 0 correctness fixes, then Habit→Goal + related-items/detail/mobile
    parity (Phases 1–2). Areas next. Views last.
11. **Database/API changes necessary?** Three FKs (Phase 1), LifeArea + five FKs (Phase 3),
    OrganizeDismissal (Phase 6), indexes, optional preferences Json; related/areas/inbox/search-v2/
    organize/calendar endpoints; goal milestone PATCH/DELETE. All additive.
12. **Performance/privacy/reliability?** Indexes on FKs, capped aggregations, DB aggregates for
    money/counts, ownership checks + negative tests per link, additive migrations with rollback,
    no new outbound data flows, capture pickers local-only so AI prompt scope does not grow.
13. **Safest implementation sequence?** §H: fixes → links → surfacing/parity → areas/inbox →
    search → home → organize → views; web+mobile together each phase; migrations only on owner
    approval; every phase independently shippable and revertible.
