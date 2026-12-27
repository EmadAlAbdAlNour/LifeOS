# ADR-0002 — Connected System Architecture & Smart-Capture-Only AI

Status: Accepted (owner decision, 2026-12-26). Supersedes the blanket AI
prohibitions in ADR-0001 §9.1, AGENTS.md §2.1, README, docs/PROJECT.md §3.6,
and docs/REQUIREMENTS.md (AI row + NFR-COST-003 as it concerns AI APIs).

## Context

The Connected Architecture Audit (`docs/architecture/`) found LifeOS's data
model substantially connected but its product experience weakly connected:
links were write-only on web and unsettable on mobile; Habit→Goal,
SavingsTarget→Goal, Transaction→Project, Life Areas, and a Universal Inbox
were missing. Smart Capture already shipped with a deterministic-first parser
and an AI fallback (`apps/web/src/lib/capture/interpreter.ts` is the only
file with provider/endpoint/credential references), contradicting five
documents that still prohibited AI outright.

## Decisions

1. **AI is allowed ONLY inside Smart Capture.** Deterministic parsing first,
   shared privacy-safe learning, AI fallback for interpretation, user review
   and confirmation before any record is created. Everywhere else: no LLM
   calls, AI insights/planning/recommendations/scheduling, relationship
   discovery, embeddings, vector search, or background AI. Organization
   assistance, search, dashboard, and calendar are deterministic rules and
   aggregations with stated reasons. Relationship/area pickers are ordinary
   UI; no additional user data is sent to AI because of connected features,
   and the Smart Capture prompt scope does not grow.
2. **Direct optional foreign keys**, not generic polymorphic linking and not
   many-to-many goals. Single-goal FKs match the progress semantics
   (TASK_AGGREGATE / HABIT_CONSISTENCY); revisit only on evidenced need.
   Notes keep a single parent (SQL CHECK `check_note_single_parent`).
3. **New links:** `HabitDefinition.goalId`, `SavingsTarget.goalId`,
   `Transaction.projectId`, one optional `areaId` (Life Areas) on
   Task/Project/Goal/HabitDefinition/Note. Finance records are excluded from
   Life Areas initially. All `onDelete: SetNull`; unlinking never deletes.
4. **Ownership:** every link target is service-checked against the caller's
   userId (400 `INVALID_RELATIONSHIP` otherwise). Composite FKs were
   evaluated and deferred: Prisma optional relations cannot carry the
   required `userId` field without rewriting every existing relation; DB FKs
   still enforce integrity. Revisit if a relation is ever rewritten anyway.
5. **Universal Inbox membership is explicit** (`inboxAt` on Task/Note, set
   only by a deliberate Save-to-Inbox action). A deliberately unlinked record
   is not unprocessed. No generic inbox table and no persisted raw capture
   text. Items leave only via explicit process actions.
6. **HABIT_CONSISTENCY** = completed eligible opportunities / eligible
   scheduled opportunities over a rolling 30-day window in the user's
   timezone, starting no earlier than habit creation; paused/archived habits
   and zero-opportunity windows are not measurable (null, never 0%/100%).
   Goal progress is the mean of linked habits' consistency, falling back to
   milestones when no habit is measurable. See
   `packages/contracts/src/habits/consistency.ts`.
7. **`Transaction.accountId` is deprecated**, not an invitation to invent an
   Account system. The column stays for backward compatibility; new code
   never populates it.
8. **Money stays exact:** Decimal(14,2), decimal strings/BigInt cents in
   DTOs and aggregation, USD/EGP/SYP (new Syrian pound only), strict
   per-currency isolation, no conversion. Dashboard finance DTOs carry
   decimal strings (chart series remain display-only numbers).
9. **Organize dismissals** reference entities without an FK — a dismissal
   record is not a domain link; orphans are harmless. Dismissal is permanent
   unless the entity materially changes afterward.
10. **Web/mobile parity is an acceptance criterion per feature**, including
    offline relationship editing on mobile. No drag-and-drop dashboard
    widgets; block visibility toggles are the customization ceiling.

## Consequences

- Docs that prohibited AI outright are corrected to this policy; future
  agents must not "fix" Smart Capture out of existence, nor expand AI beyond
  it.
- Migrations are additive; existing records remain valid unlinked.
- The generated Prisma client is committed and CI-guarded against schema
  drift.
