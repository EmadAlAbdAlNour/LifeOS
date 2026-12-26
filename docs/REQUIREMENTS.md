# Life OS — Requirements Specification (docs/REQUIREMENTS.md)

This document specifies the formal, testable functional and non-functional requirements for **Life OS**. All requirements have stable identifiers to enable traceability throughout development, testing, and phase verification.

---

## 1. Requirement Conventions and Priority Classification

- **Requirement Identifiers**:
  - `FR-XXX-###`: Functional Requirements.
  - `NFR-XXX-###`: Non-Functional Requirements.
- **Classification**:
  - **[Mandatory — Phase Target]**: Core requirement required for the targeted release.
  - **[Future Enhancement]**: Documented potential capability that is explicitly out of scope for the initial release and must not be implemented prematurely.
- **Testability Rule**: Every requirement must define clear verification criteria that can be validated through automated tests or deterministic manual inspection.

---

## 2. Functional Requirements

### 2.1 Home & Daily Planning (`FR-HOME`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **FR-HOME-001** | Today's Priorities View | The system shall display a curated view of up to 5 prioritized tasks due today or explicitly pinned by the user for today's focus. | Automated test verifies query filters tasks by `dueDate = today` and ordered by `priority DESC`. |
| **FR-HOME-002** | Upcoming Tasks & Deadlines | The system shall display a chronological feed of tasks, project milestones, and goal targets scheduled for the next 7 days. | Unit test verifies date-range filtering and chronological sorting across tasks, projects, and goals. |
| **FR-HOME-003** | Overdue Task Prominence | Overdue tasks (due date in the past and status $\neq$ `DONE` or `CANCELLED`) must be visually distinct and prominently surfaced at the top of the daily view. | Visual inspection and test verifying overdue badge and sorting precedence over today's tasks. |
| **FR-HOME-004** | Habit Check-In Callout | The system shall surface pending habit check-ins for the current day, showing both positive replacement behaviors and tracking for monitored unwanted habits. | Test verifies habits scheduled for the current day with no record logged appear in the pending check-in list. |
| **FR-HOME-005** | Daily Progress Snapshot | The system shall compute and display a daily completion summary: percentage of scheduled tasks completed and habit check-ins logged for the day. | Unit test verifies arithmetic calculation: $\frac{\text{Completed Items}}{\text{Total Scheduled Items}} \times 100$. |
| **FR-HOME-006** | Quick-Action Entry | The dashboard shall provide rapid one-click / one-tap actions to create a task, log an expense, record a habit check-in, or create a note. | E2E test verifies clicking each quick-action button opens the corresponding creation modal/screen. |

---

### 2.2 Tasks (`FR-TASK`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **FR-TASK-001** | Task CRUD Lifecycle | The system shall allow the user to create, read, update, and delete tasks with title, description, priority, status, and due date. | Integration tests verify all HTTP CRUD endpoints and Prisma database mutations. |
| **FR-TASK-002** | Priority Levels | Tasks must support four explicit priority levels: `P1_URGENT`, `P2_HIGH`, `P3_MEDIUM`, and `P4_LOW`. | Validation schema test asserts rejecting invalid priority strings. |
| **FR-TASK-003** | Task Statuses | Tasks must support five discrete statuses: `TODO`, `IN_PROGRESS`, `BLOCKED`, `DONE`, and `CANCELLED`. | Validation test verifies valid state transitions and rejection of unknown status values. |
| **FR-TASK-004** | Project & Goal Association | A task may optionally be associated with one `ProjectId` and one `GoalId`. Tasks can also exist without any association. | Database schema tests verify foreign key nullability and relational cascade integrity. |
| **FR-TASK-005** | Due Dates & Times | Tasks shall support an optional due date and optional specific due time, stored in UTC with user timezone offset preservation. | Unit test verifies timezone conversion and past-date flagging. |
| **FR-TASK-006** | Recurrence Engine | The system shall support recurring tasks with rules: `DAILY`, `WEEKLY` (on specified days of the week), `MONTHLY` (on specified day of month), or `YEARLY`. Recurrence calculation must be **schedule-anchored**. | Unit test verifies next occurrence calculation is anchored to the schedule timeline rather than task completion timestamp. |
| **FR-TASK-007** | Recurring Task Generation & Duplicate Prevention | When a recurring task instance is marked as `DONE`, the system shall generate the next task instance based on its schedule anchor. If an overdue task is completed, it advances to the next upcoming scheduled date, preventing backlogged duplicate cascades. A compound unique constraint on `(parentTaskId, dueDate)` shall prevent duplicate pending instances for the same schedule slot. | Unit tests verify: 1) Overdue task completion generates only the next upcoming instance; 2) Multiple clicks do not create duplicate task instances. |
| **FR-TASK-008** | Subtasks / Checklist Items | Tasks shall optionally support an ordered list of checklist items (title and completion boolean). | Integration test verifies adding, completing, and deleting subtasks updates parent completion state. |

---

### 2.3 Projects (`FR-PROJ`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **FR-PROJ-001** | Project CRUD | The user shall be able to create, read, update, and delete projects with name, description, target completion date, and color/icon tag. | Integration tests verify project API endpoints and database operations. |
| **FR-PROJ-002** | Project Statuses | Projects must support four statuses: `PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`, and `ARCHIVED`. | Schema tests verify status enum constraints. |
| **FR-PROJ-003** | Task Association | Multiple tasks can be linked to a single project. Deleting a project must support cascading task disassociation (`SET NULL`) or deletion based on user prompt. | Relational integrity tests confirm foreign key handling on project deletion. |
| **FR-PROJ-004** | Milestones | A project shall support sequential milestones with titles and target due dates to represent distinct stages. | Test verifies adding milestones and ordering them chronologically. |
| **FR-PROJ-005** | Automated Progress Tracking | Project progress percentage must be dynamically calculated as: $\frac{\text{Completed Tasks}}{\text{Total Linked Tasks}} \times 100$. If a project has no tasks, progress defaults to 0% (or milestone completion if milestones are used). | Unit tests verify calculation logic across projects with 0 tasks, partial tasks, and 100% completed tasks. |
| **FR-PROJ-006** | Project Archiving | The user can archive completed or abandoned projects. Archived projects must be hidden from active navigation views but remain retrievable via an archive filter. | Query tests verify default project listings exclude `status = ARCHIVED`. |
| **FR-PROJ-007** | Goal Alignment | A project may optionally be linked to a parent `GoalId` to contribute to high-level goal progress. | Test verifies linked project progress updates parent goal progress. |

---

### 2.4 Goals (`FR-GOAL`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **FR-GOAL-001** | Goal Definition | The user shall be able to define goals with title, description, category, target deadline, and metric type. | API and schema tests verify goal creation with valid fields. |
| **FR-GOAL-002** | Goal Metric Types | Goals must support three explicit metric types:  <br>1. `NUMERIC`: Target number (e.g., save $5,000, read 20 books).  <br>2. `TASK_AGGREGATE`: Completion of linked projects/tasks.  <br>3. `HABIT_CONSISTENCY`: Target consistency percentage over a rolling period. | Schema test verifies validation for `initialValue`, `currentValue`, and `targetValue` based on `metricType`. |
| **FR-GOAL-003** | Progress Calculation Formula | For `NUMERIC` goals, progress is calculated as:  $$\text{Progress \%} = \min\left(100, \max\left(0, \frac{\text{currentValue} - \text{initialValue}}{\text{targetValue} - \text{initialValue}} \times 100\right)\right)$$ | Comprehensive unit tests cover initial, partial, target, over-target, and zero-division edge cases. |
| **FR-GOAL-004** | Task & Project Aggregation | For `TASK_AGGREGATE` goals, progress is calculated dynamically as the average progress of all directly linked projects and standalone tasks. | Unit test verifies aggregate formula against mock task and project datasets. |
| **FR-GOAL-005** | Deadline Tracking | The system shall compute days remaining until the target deadline and categorize goals into: `ON_TRACK`, `AT_RISK`, `BEHIND`, or `EXPIRED`. | Unit tests verify velocity calculations based on elapsed time vs. percent progress achieved. |
| **FR-GOAL-006** | Milestone Checkpoints | Goals shall support intermediate target dates and values to enable paced progress reviews. | Test verifies milestone CRUD on goal records. |
| **FR-GOAL-007** | Goal Archiving | Completed or retired goals can be marked `COMPLETED` or `ARCHIVED` and reviewed in a historical achievements section. | Query tests verify archived goals are segregated from active dashboard views. |

---

### 2.5 Habit Management — Core Feature (`FR-HABIT`)

> **Architectural Distinction**: The habit domain distinguishes three distinct models:
> 1. **Habit Definition**: Core metadata, intent, cue catalog, and replacement mapping.
> 2. **Habit Schedule**: Frequency constraints, schedule days, and target daily/weekly counts.
> 3. **Habit Check-In / Record**: Timestamped event recording attempts, resisted triggers, slips, replacement executions, and reflection notes.

```mermaid
classDiagram
    class HabitDefinition {
        +UUID id
        +String title
        +HabitType type (POSITIVE | UNWANTED)
        +String desiredOutcome
        +String triggers (cues, contexts, emotions)
        +String consequences
        +UUID replacementHabitId (nullable)
        +Boolean isArchived
    }

    class HabitSchedule {
        +UUID id
        +UUID habitDefinitionId
        +ScheduleType frequency (DAILY | SPECIFIC_DAYS | TARGET_PER_WEEK)
        +Int[] targetDaysOfWeek
        +Int targetCountPerPeriod
        +TimeOfDay preferredTimeOfDay
    }

    class HabitRecord {
        +UUID id
        +UUID habitDefinitionId
        +DateTime timestamp
        +RecordType status (COMPLETED_REPLACEMENT | RESISTED_TRIGGER | SLIP | REGULAR_COMPLETION)
        +String emotionalState
        +String contextNote
        +String recoveryAction
    }

    HabitDefinition "1" --> "1" HabitSchedule : configured by
    HabitDefinition "1" --> "*" HabitRecord : tracked by
    HabitDefinition "0..1" --> "0..1" HabitDefinition : replaced by
```

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **FR-HABIT-001** | Dual Habit Workflows | The system must natively support two distinct habit workflows:  <br>1. Reducing / stopping an `UNWANTED` habit.  <br>2. Establishing and maintaining a `POSITIVE` habit. | Validation schema tests verify `type` discriminator accepts `POSITIVE` and `UNWANTED`. |
| **FR-HABIT-002** | Unwanted Habit Definition | When creating an `UNWANTED` habit, the system shall capture: title, desired outcome, observed cues/triggers, context/locations, emotional states, and perceived consequences. | Form validation tests verify saving unwanted habit definitions with optional cue metadata. |
| **FR-HABIT-003** | Positive Replacement Association | The system shall allow an `UNWANTED` habit to be explicitly linked to a `POSITIVE` replacement habit (`replacementHabitId`). Users can also create independent positive habits. | Test verifies self-referencing relationship in habit model and validates both linked and standalone creation. |
| **FR-HABIT-004** | Habit Schedule Configuration | Each habit definition must have an associated schedule defining target frequency (`DAILY`, `SPECIFIC_DAYS`, or `TARGET_COUNT_PER_WEEK`) and optional time-of-day cues. | Unit test validates schedule creation and parsing of schedule rules. |
| **FR-HABIT-005** | Quick Daily Check-In | The system shall provide an intuitive check-in interface requiring $\le 30$ seconds to record daily habit status for all scheduled habits. | Usability test and component integration test verify check-in flow requires $\le 3$ clicks/taps per habit. |
| **FR-HABIT-006** | Check-In Record Types | Habit records must support non-judgmental record types: `REGULAR_COMPLETION` (for positive), `RESISTED_TRIGGER`, `COMPLETED_REPLACEMENT`, and `SLIP`. | Schema test verifies enum values for `HabitRecordType`. |
| **FR-HABIT-007** | Neutral Slip Logging | Recording a slip shall prompt for constructive context: "What triggered this?", "What emotional state preceded this?", and "What replacement behavior can be used next time?". | UI integration test verifies slip dialogue presents non-judgmental prompts and stores notes in `HabitRecord`. |
| **FR-HABIT-008** | Absolute Prohibition of Punitive Streaks | The system shall **never** display punitive streak resets (e.g., "Streak broken: Day 0") or use shame-based red banners when a slip is logged. | Review of UI rendering logic and tests confirm absence of streak reset mechanics upon logging slips. |
| **FR-HABIT-009** | Rolling Trend Metrics | Progress for both positive and unwanted habits shall be measured via rolling consistency metrics:  <br>- 7-day, 30-day, and 90-day consistency percentages.  <br>- Slip frequency reduction trend (e.g., "Occurred 2 times this week vs. 5 times last week"). | Unit test verifies rolling calculation algorithms over 7, 30, and 90-day sliding windows. |
| **FR-HABIT-010** | Low-Friction Entry | Habit records must require only a single tap to log a routine completion; detailed contextual notes (triggers, reflections) must remain completely optional. | Test verifies check-in API accepts records with null/empty notes and logs successful completion. |
| **FR-HABIT-011** | Reflection Notes | Users shall be able to review all historical notes associated with a habit to analyze which replacement behaviors were most effective over time. | Query test verifies fetching habit records with non-empty notes sorted chronologically. |
| **FR-HABIT-012** | Habit Archiving & Pausing | The system shall allow habits to be `PAUSED` (e.g., during illness or travel) or `ARCHIVED` without deleting historical record logs or penalizing metrics. | Integration test confirms pausing a habit excludes it from active check-in requirements. |
| **FR-HABIT-013** | Recommended Data Model | The initial schema must separate `HabitDefinition`, `HabitSchedule`, and `HabitRecord` as discrete relational entities with foreign key constraints. | Schema test verifies relational integrity and indexing on `(habitDefinitionId, timestamp)`. |
| **FR-HABIT-014** | Habit Analytics Summary | The system shall generate weekly and monthly summary reports highlighting replacement behavior adoption rate and trigger resilience. | Unit test verifies aggregate query calculating: $\frac{\text{Resisted} + \text{Completed Replacement}}{\text{Total Trigger Events}} \times 100$. |
| **FR-HABIT-015** | Clinical & Medical Disclaimer | The habit module must permanently display a clear disclaimer: *"Life OS is a personal habit and productivity tool. It does not provide medical advice, diagnosis, or clinical treatment for substance dependence or psychological disorders."* | UI test asserts presence of disclaimer text in both English and Arabic views. |

---

### 2.6 Personal Finances (`FR-FIN`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **FR-FIN-001** | Transaction Recording | The user shall be able to record income and expense transactions with date, amount, currency, category, account, payment method, and description. | Integration test verifies transaction CRUD endpoints and database persistence. |
| **FR-FIN-002** | Exact Decimal Monetary Precision & Display Separation | All monetary amounts must be stored in PostgreSQL as `NUMERIC(14, 2)` / `DECIMAL(14, 2)` mapped to `Prisma.Decimal` in TypeScript. Precision: 14 digits (up to 999,999,999,999.99, or just under one trillion currency units), Scale: 2 decimal places. Scope is optimized for 2-decimal currencies (`USD`, `EGP`, and New `SYP`), with the documented limitation that 3-decimal currencies or sub-cent micro-fees require future schema migration. Floating-point binary storage (`FLOAT`/`REAL`/JS `number`) is strictly prohibited. Database storage is strictly separated from currency-specific display formatting: `USD` and `EGP` display 2 decimal places, while `SYP` displays 0 decimals for whole cash amounts (or 2 decimals when fractional amounts exist), with display-only `ROUND_HALF_UP` rounding. | Database schema validation verifies column type is `Decimal(14, 2)`. Arithmetic unit test confirms $0.10 + 0.20 = 0.30$ without precision drift. |
| **FR-FIN-003** | Supported Currencies & New SYP Only Policy | Every transaction must store an explicit ISO 4217 currency code validated against the supported whitelist: `USD` (US Dollar), `EGP` (Egyptian Pound), and `SYP` (New Syrian Pound). The user can define a default wallet currency among these three. **Confirmed product policy**: Life OS exclusively records new financial transactions in the new Syrian pound denomination (`SYP`). Historical expenses using the old denomination, redenomination, conversion, import, or normalization logic for old values are strictly out of scope. No fields, tables, UI controls, or configuration options for the old denomination exist. | Schema validation test rejects transactions with missing currencies, currencies not in `['USD', 'EGP', 'SYP']`, or any references to old-denomination schemas. |
| **FR-FIN-004** | Hierarchical Categories | Categories must support a two-tier hierarchy (Parent Category $\rightarrow$ Subcategory) and distinguish between `INCOME` and `EXPENSE`. | Schema test verifies self-referencing parent category foreign key. |
| **FR-FIN-005** | Monthly Budgets per Currency | The system shall allow setting monthly spending budgets per category for a specific currency. The system shall calculate spent percentage and remaining budget strictly within that currency. | Unit test verifies budget calculation: $\text{Remaining} = \text{Budget} - \sum \text{Expenses}$ within the matching currency. |
| **FR-FIN-006** | Budget Alerts | The system shall provide visual warnings when category spending reaches 80% and exceeds 100% of the budgeted amount. | Unit test verifies alert state calculation based on budget threshold formulas. |
| **FR-FIN-007** | Savings Targets per Currency | The user shall be able to define savings targets with target amounts, target dates, and allocated savings amounts in a specified currency (`USD`, `EGP`, or `SYP`), tracking progress toward the goal. | Unit test verifies savings progress: $\frac{\text{Current Savings}}{\text{Target Amount}} \times 100$ within the target currency. |
| **FR-FIN-008** | Monthly Financial Totals per Currency | The system shall compute monthly cash flow metrics segregated by currency: Total Income, Total Expenses, Net Cash Flow ($\text{Income} - \text{Expenses}$), and Savings Rate. | Unit tests verify calculations are computed independently per currency code without cross-contamination. |
| **FR-FIN-009** | Financial Privacy & Isolation | Financial records must never be transmitted to third parties, external aggregators, or telemetry services. Access requires session authentication. | Network and code audit verifies zero external network calls in finance endpoints. |
| **FR-FIN-010** | CSV Import & Export | The user can export all transactions to standard CSV format and import transactions from bank-exported CSV files via a column-mapping interface with currency selection. | Unit test verifies round-trip CSV serialization and deserialization with currency preservation. |
| **FR-FIN-011** | Strict Currency Isolation | The system shall **never** add, subtract, or compare amounts in different currencies as if they were equivalent. Any aggregated dashboard views must group and display totals separately by currency (`USD`, `EGP`, `SYP`). | Unit tests verify attempting to aggregate transactions of differing currencies throws a validation error or returns segregated summaries. |
| **FR-FIN-012** | Exclusion of Currency Conversion | The system shall **not** include automated currency conversion, synthetic exchange rates, or third-party exchange-rate APIs unless explicitly specified in a future approved phase. | Code audit confirms zero exchange-rate tables, scrapers, or conversion endpoints exist. |

---

### 2.7 Notes (`FR-NOTE`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **FR-NOTE-001** | Note CRUD & Markdown | The user shall be able to create, view, edit, and delete notes with title, rich Markdown content, tags, and timestamps. | Integration test verifies Markdown storage, retrieval, and sanitization against XSS. |
| **FR-NOTE-002** | Explicit Relational Associations & Intentional Deletion | A note may optionally link to domain entities via explicit, nullable foreign keys in the `Note` table: `taskId` (references Task), `projectId` (references Project), `goalId` (references Goal), or `habitDefinitionId` (references HabitDefinition), configured with `ON DELETE SET NULL` to preserve database referential integrity without cascading note loss. When a parent entity is deleted, the note must preserve historical audit context (parent title and detachment timestamp) to prevent silent orphaning. An explicit product decision (interactive deletion prompt vs. automatic inbox migration) will govern the final UX flow. | Database schema tests verify foreign key constraints, nullable assignment, and `SET NULL` behavior; unit tests confirm unlinked notes retain historical parent context. |
| **FR-NOTE-003** | Full-Text Search | The system shall support high-speed full-text search across note titles and content, matching both English and Arabic text. | Test verifies PostgreSQL full-text search query returns matching notes across both languages. |
| **FR-NOTE-004** | Note Tagging & Filtering | Notes can be tagged with custom alphanumeric tags. The user can filter notes by one or more tags. | Query test verifies filtering notes by multiple tag intersections. |
| **FR-NOTE-005** | Note Archiving & Pinning | Notes can be pinned to the top of the list for quick access or archived to remove them from active search views. | Test verifies sorting: pinned notes appear first; archived notes hidden by default. |
| **FR-NOTE-006** | Plain Text & Markdown Export | The user can export any note as a `.md` file or export all notes in a zip archive. | Integration test verifies export endpoint returns valid Markdown files. |

---

### 2.8 Localization and RTL Support (`FR-I18N`)
> **Mandatory from First Usable Release**

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **FR-I18N-001** | Supported Languages | The system must provide complete, production-ready interface translations in English (`en`) and Arabic (`ar`). | Automated test verifies that all translation keys in `en.json` have corresponding non-empty keys in `ar.json`. |
| **FR-I18N-002** | Global Language Selector | A prominent, accessible language switcher must be available in settings and the main navigation on both web and mobile clients. | E2E test verifies switching language changes UI text immediately without application restart. |
| **FR-I18N-003** | Persistent Language Preference | The selected language preference must be stored locally in client persistence and synced to the user profile on the backend. | Test verifies language preference persists across page reloads and mobile app restarts. |
| **FR-I18N-004** | True RTL Layout Mirroring | When Arabic is active:  <br>- Layout direction must switch to `dir="rtl"`.  <br>- Navigation drawers, sidebars, and panels must mirror position (right side).  <br>- Directional icons (e.g., chevrons, arrows, progress bars) must flip horizontally.  <br>- Text alignment must default to right-aligned. | Visual regression tests on web and mobile verify layout mirroring and icon flipping under Arabic. |
| **FR-I18N-005** | Bidirectional Text Isolation | The system must correctly render mixed-direction text (e.g., English code snippets, URLs, or brand names inside an Arabic paragraph) using Unicode Bidi isolation (`<bdi>` or platform equivalents). | Automated rendering tests verify proper rendering of mixed Arabic/English strings without punctuation distortion. |
| **FR-I18N-006** | Locale-Aware Numbers, Dates & Currencies | Dates, times, numbers, and currency values must format according to the active locale: Gregorian calendar with localized Arabic month names for `ar`, standard ISO/local for `en`; currency values formatted with localized symbols for `USD`, `EGP`, and `SYP`. | Unit tests verify `Intl.DateTimeFormat` and `Intl.NumberFormat` outputs for `en-US` and `ar-SA` across `USD`, `EGP`, and `SYP`. |
| **FR-I18N-007** | Zero Hardcoded Strings | All user-facing strings (labels, placeholders, buttons, validation errors, dialog messages, empty states, a11y labels) must be externalized in translation dictionaries. | Linter / static analysis test scans codebase and fails if raw text literals exist in JSX/TSX components. |
| **FR-I18N-008** | Shared Localization Architecture | Translation keys and schema dictionaries must be maintained in a shared structure to ensure 100% key parity between web and mobile clients. | Script test validates key consistency between client translation bundles. |

---

### 2.9 Theming and Visual Appearance (`FR-THEME`)
> **Mandatory from First Usable Release**

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **FR-THEME-001** | Dual Theme Availability | The system must provide distinct, fully styled Light and Dark themes from the first usable release on both web and mobile clients. | Automated screenshot / visual tests confirm both themes render without unstyled elements. |
| **FR-THEME-002** | Theme Selector & Modes | The user can select between three options: `LIGHT`, `DARK`, or `SYSTEM` (auto-detects operating system appearance). | E2E test verifies selecting Light, Dark, or System adjusts interface theme accordingly. |
| **FR-THEME-003** | Persistent Theme Preference | The selected theme preference must persist across user sessions, device reboots, and browser reloads. | Integration test verifies theme preference is retained in `localStorage` / `SecureStore`. |
| **FR-THEME-004** | WCAG 2.1 AA Contrast Compliance | All text, interactive icons, borders, and controls in both Light and Dark modes must strictly satisfy WCAG 2.1 Level AA contrast ratios ($\ge 4.5:1$ for normal text, $\ge 3:1$ for large text and UI components). | Automated axe-core / Lighthouse audit passes with 0 contrast violations in both themes. |
| **FR-THEME-005** | Semantic Design Tokens | All UI elements must consume semantic tokens from `packages/design-tokens` (e.g., `--color-surface-primary`, `--color-text-secondary`, `--color-accent`). Hard-coded hex/rgb values in components are prohibited. | Linter rule flags any CSS/style declaration referencing raw color hex codes. |
| **FR-THEME-006** | Cross-Client Visual Symmetry | Surface elevations, border radii, typography scale, and color palettes must share identical visual semantics across the web dashboard and mobile app. | Design token audit verifies web CSS tokens map 1:1 to mobile React Native token constants. |

---

### 2.10 Data Ownership & Privacy (`FR-DATA`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **FR-DATA-001** | Complete Data Export | The user can trigger a full data export generating a single standardized ZIP/JSON file containing all user records across all domains (tasks, projects, goals, habits, finances, notes). | Integration test verifies export endpoint returns valid JSON with all domain tables represented. |
| **FR-DATA-002** | Telemetry, Analytics & Tracking Prohibition | Cloud-hosted application data storage using the approved Vercel + Neon PostgreSQL architecture (per ADR 0001) is permitted to support convenient multi-client access. The application must function without requiring persistent third-party cloud analytics, telemetry, or external trackers. Furthermore, Life OS source code, client applications, and product features are strictly prohibited from integrating third-party analytics, behavioral tracking, advertising tracking, session-replay, or external telemetry/crash-reporting SDKs or services. This is a permanent project constraint applying across all current and future phases. All outbound application requests must be attributable to an approved, documented purpose (Life OS API, authentication, approved infrastructure, or necessary static resources); transmitting user behavior, analytics identifiers, or telemetry to external tracking services is strictly prohibited. | Static code audit confirms zero tracking SDKs. Web and mobile QA must inspect actual runtime network traffic, document unexpected destinations, and verify that prohibited tracking requests are absent. |
| **FR-DATA-003** | Account & Data Erasure | The user can execute a complete data purge that irreversibly deletes all associated records from the PostgreSQL database. | Integration test verifies executing account wipe deletes all user foreign keys via cascading delete. |
| **FR-DATA-004** | Backup and Recovery Scripting | The project documentation must provide ready-to-run backup (`pg_dump`) and restore (`pg_restore`) scripts for the PostgreSQL database. | Manual execution test validates successful dump and restore into a fresh PostgreSQL test instance. |

#### 2.10.1 Authoritative Scope Definition for Tracking, Telemetry, and Infrastructure Storage (FR-DATA-002)

Following the project owner's authoritative product and architectural decision:
1. **Cloud-Hosted Persistence**: Life OS utilizes cloud-hosted persistence to provide seamless access across web and mobile clients. The approved architecture combining Next.js App Router API route handlers on Vercel Hobby with managed Neon PostgreSQL (per ADR 0001) is explicitly permitted.
2. **Permanent Prohibition on Third-Party Tracking**: Life OS source code, dependencies, and product features must not integrate third-party analytics, behavioral tracking, advertising tracking, session-replay, or external telemetry/crash-reporting SDKs or services. This is a permanent architectural constraint. Such services must never be introduced in future phases as a default engineering, optimization, monitoring, or product-analytics choice.
3. **Explicit Scope Boundaries**:
   - **Permitted Application & Infrastructure Traffic**:
     - User authentication and session-management requests.
     - Direct Life OS API requests between clients and serverless route handlers.
     - Required database connections and queries between API handlers and PostgreSQL pooler/direct instances.
     - Essential security and operational logging, strictly subject to data minimization and appropriate access controls.
     - Necessary communications with the already-approved hosting and database infrastructure (Vercel and Neon).
     - Necessary static-resource requests (such as local/approved typography, UI assets, and application dependencies).
   - **Prohibited Application Tracking**:
     - Sending user behavior, product-usage events, analytics identifiers, advertising identifiers, session recordings, or diagnostic telemetry to third-party tracking/analytics services.
     - Introducing analytics, advertising, session-replay, or external telemetry SDKs or endpoints into the application.
     - Adding such integrations in future phases without an explicit scope change authorized by the project owner.
4. **Third-Party Dependency & Endpoint Governance**: Any proposed new external endpoint, dependency, or SDK must be reviewed against the permanent no-tracking policy before adoption.
5. **Provider-Side Logging Boundary**: Utilizing Vercel and Neon does not guarantee that hosting providers themselves collect zero operational or security logs at the infrastructure layer. Provider-side infrastructure logging under their respective service terms is treated as a distinct operational infrastructure matter and does not constitute permission to integrate application-level tracking.
6. **Runtime Network Verification Criteria**:
   - All outbound application requests must be reviewed and attributable to an approved, documented purpose.
   - Required Life OS API traffic, authentication, approved infrastructure communication, and necessary static-resource requests are permitted.
   - No requests may transmit analytics events, behavioral profiles, advertising identifiers, session recordings, or prohibited telemetry to external tracking services.
   - Any proposed new external endpoint or SDK must be reviewed against the permanent no-tracking policy before adoption.
   - Web and mobile QA (Phases 6, 7, and 9) must inspect actual runtime network traffic, document unexpected destinations, and verify that prohibited tracking requests are absent.

---

## 3. Non-Functional Requirements

### 3.1 Security & Authentication (`NFR-SEC`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **NFR-SEC-001** | Password Hashing | All user passwords must be hashed using `bcrypt` with work factor $\ge 12$ (or `Argon2id`). Passwords must never be stored or logged in plain text, and inputs exceeding bcrypt's 72-byte UTF-8 limit must be rejected prior to hashing. | Unit test verifies password hash algorithm, rejection of >72-byte passwords, and asserts plain text is never stored in DB. |
| **NFR-SEC-002** | Stateless Access JWT & Persisted Refresh Lifecycle | Authentication shall use short-lived cryptographically signed JWT access tokens (15-minute lifespan) verified statelessly on every API request, paired with a persisted refresh-token lifecycle supporting rotation and single-use revocation. Refresh token hashes (SHA-256) are persisted in PostgreSQL to enable rotation, revocation, and family-based reuse detection. The web client uses `HttpOnly`, `Secure` (production), `SameSite=Strict` cookies. The native mobile client uses `Authorization: Bearer <token>` with refresh credentials managed via OS `SecureStore`. | Security test verifies stateless JWT claim verification, refresh token rotation, reuse revocation, cookie attributes on web, and secure storage adapter on mobile. |
| **NFR-SEC-003** | Strict User Isolation | Every database query and mutation executed by the backend must scope records by the authenticated user's `userId`. Cross-user data leakage must be impossible. | Integration tests verify User A cannot read, update, or delete User B's records (HTTP 403/404). |
| **NFR-SEC-004** | Transport Layer Security | All communications between clients and the backend API must be encrypted using TLS 1.3 (minimum TLS 1.2). | Automated check verifies HTTPS enforcement and HSTS header presence. |
| **NFR-SEC-005** | Rate Limiting | The backend API must enforce atomic, persistent PostgreSQL-backed rate limiting on sensitive authentication endpoints (e.g., login attempts) to prevent brute-force attacks across serverless instances without paid external cache services. | Integration test confirms exceeding rate limit returns HTTP 429 Too Many Requests. |
| **NFR-SEC-006** | Input Sanitization & XSS Prevention | All user inputs (especially Markdown content and notes) must be sanitized against Cross-Site Scripting (XSS) before rendering. | Automated test injects malicious `<script>` payloads and verifies clean rendering. |
| **NFR-SEC-007** | CORS Policy | The backend API must enforce a strict Cross-Origin Resource Sharing (CORS) policy allowing requests only from verified origins and the mobile app scheme. | Test verifies requests with unauthorized `Origin` headers are rejected with HTTP 403. |
| **NFR-SEC-008** | No Secrets in Source Control | Repository must contain zero committed credentials, tokens, or private keys. All configurations must be sourced via environment variables validated at startup. | Pre-commit git hooks and CI scanners detect and block any credential commits. |

---

### 3.2 Input Validation (`NFR-VAL`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **NFR-VAL-001** | Shared Schema Validation | All incoming API requests and client-side form submissions must be validated using shared Zod schemas (`packages/validation`). | Schema test suite verifies validation logic catches type mismatches, missing fields, and out-of-range values. |
| **NFR-VAL-002** | Strict Payload Stripping | The backend must strip any unrecognized fields from incoming JSON payloads to prevent mass-assignment vulnerabilities. | Integration test sends extraneous fields in request body and confirms they are discarded before ORM insertion. |
| **NFR-VAL-003** | Localized Validation Errors | Validation error messages must return structured error keys allowing clients to display localized error messages in the user's active language. | Test verifies validation failure returns structured JSON `{ field, code, messageKey }`. |

---

### 3.3 Database & Migrations (`NFR-DB`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **NFR-DB-001** | Version-Controlled Migrations | All schema modifications must be executed via Prisma migrations (`prisma migrate`). Manual SQL alterations are prohibited. | CI pipeline verifies database can be instantiated from scratch via `prisma migrate deploy`. |
| **NFR-DB-002** | Relational Integrity & Cascades | Database tables must enforce foreign key constraints, cascading deletes, and unique compound indices where appropriate. | Schema verification confirms FK constraints and non-null constraints are enforced at the DB level. |
| **NFR-DB-003** | Connection Pooling for Serverless | The application must connect to PostgreSQL through a transaction connection pooler (e.g., PgBouncer or managed transaction pooler) to support serverless route handler scaling without exhausting database connection limits. | Integration test verifies database client connects successfully through connection pooler URL. |
| **NFR-DB-004** | Indexing Strategy | High-frequency query columns (`userId`, `status`, `dueDate`, `habitDefinitionId`, `timestamp`, `projectId`, `currency`) must be indexed for query performance. | PostgreSQL query plan inspection (`EXPLAIN ANALYZE`) verifies index usage on filtered queries. |

---

### 3.4 Error Handling (`NFR-ERR`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **NFR-ERR-001** | Unified Error Response Envelope | All API errors must return a standardized JSON structure:  <br>`{ "success": false, "error": { "code": "STRING", "message": "STRING", "details": [] } }` | Automated API test validates error response schema across 400, 401, 403, 404, and 500 responses. |
| **NFR-ERR-002** | Safe Server Errors | Internal server exceptions (500) must log full stack traces on the server but return sanitized, generic error codes to clients to prevent information disclosure. | Test triggers deliberate server error and asserts response contains no stack traces or DB error strings. |
| **NFR-ERR-003** | Client Error Boundaries | Both web and mobile applications must implement graceful React Error Boundaries displaying localized fallback screens rather than crashing the application. | Component test triggers render exception and verifies display of fallback recovery UI. |

---

### 3.5 Accessibility (`NFR-A11Y`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **NFR-A11Y-001** | Keyboard Navigation | The web dashboard must be fully navigable via keyboard alone (Tab, Shift+Tab, Enter, Space, Escape, Arrow keys) with visible focus indicators. | Keyboard navigation test validates all interactive elements are reachable and operable without a mouse. |
| **NFR-A11Y-002** | Screen Reader Support | All interactive components, icons, dialogs, and form inputs must have descriptive, localized `aria-label` (web) and `accessibilityLabel` (mobile) attributes. | Accessibility audit tool confirms 100% of interactive icons have accessible names in English and Arabic. |
| **NFR-A11Y-003** | Scalable Typography | The mobile application must respect device font-scaling settings (Android Dynamic Font Scaling) without truncating text or breaking layouts. | Mobile UI test verifies layout integrity when device font size is set to 150%. |
| **NFR-A11Y-004** | Semantic HTML5 | The web client must use semantic HTML5 elements (`<main>`, `<nav>`, `<aside>`, `<header>`, `<article>`, `<button>`) rather than generic `<div>` soup. | DOM inspection test verifies semantic hierarchy on all primary dashboard views. |
| **NFR-A11Y-005** | Minimum Touch Targets | On both mobile and touch-enabled web devices, all interactive elements must provide a minimum touch target area of $44 \times 44$ CSS pixels / points. | Automated layout test asserts all clickable elements meet minimum bounding box criteria. |

---

### 3.6 Performance & Reliability (`NFR-PERF`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **NFR-PERF-001** | Serverless API Response Targets | 95% of standard read and write API endpoints running on Vercel Hobby serverless runtime must be engineered toward a non-guaranteed internal target of responding in $\le 200\text{ ms}$ under normal network conditions, operating well within Vercel Hobby's platform execution duration ceiling (configurable up to 300 seconds under Vercel Fluid Compute per official documentation, October 2026). | Latency benchmark verifies p95 latency $\le 200\text{ ms}$ in staging environment. |
| **NFR-PERF-002** | Database Query Efficiency | Database queries must avoid N+1 query patterns by utilizing Prisma `include`/`select` joins and explicit indexing. | Query log analysis during integration tests verifies absence of repetitive N+1 database queries. |
| **NFR-PERF-003** | List Virtualization & Pagination | Large lists (transactions, completed tasks, habit records, notes) must implement pagination or windowed virtualization (`FlashList` on mobile). | Performance test renders 1,000 items and verifies memory footprint remains bounded. |
| **NFR-PERF-004** | Client Bundle Size | Web client initial JS bundle size must not exceed 200KB gzipped for initial route load, utilizing code splitting. | Build analyzer script verifies initial bundle budget during CI build. |
| **NFR-PERF-005** | Graceful Connection Recovery | Both web and mobile clients must handle intermittent network disconnections gracefully, providing clear offline indicators and retry mechanisms. | Network throttling test verifies offline banner display and automatic reconnection. |

---

### 3.7 Testing & Quality Assurance (`NFR-TEST`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **NFR-TEST-001** | Business Logic Unit Test Coverage | Core business logic (habit trends, financial totals in `USD`/`EGP`/`SYP`, goal progress formulas, recurrence engine) must maintain $\ge 90\%$ branch test coverage. | Vitest coverage report confirms $\ge 90\%$ branch coverage on domain calculation modules. |
| **NFR-TEST-002** | API Integration Tests | All API endpoints must have automated integration tests verifying authentication, authorization, validation, and database state transitions. | Integration test suite executes against a clean test database with 100% passing results. |
| **NFR-TEST-003** | End-to-End User Journeys | Critical user workflows (creating a task, recording a habit check-in, logging an expense in each currency, switching language/theme) must be validated via automated E2E tests. | Playwright (web) and Detox/Maestro (mobile) test suites execute successfully in CI. |
| **NFR-TEST-004** | Automated Type-Checking & Linting | CI must enforce zero TypeScript errors (`tsc --noEmit`), zero ESLint errors, and clean Prettier formatting across the entire repository. | CI workflow fails if `pnpm check` or `pnpm lint` reports any warning or error. |

---

### 3.8 Cost Control & Zero Recurring Cost (`NFR-COST`)

| ID | Title | Specification | Verification Criteria |
| :--- | :--- | :--- | :--- |
| **NFR-COST-001** | Zero Infrastructure Cost Baseline on Vercel Hobby | The primary deployment architecture must run entirely on Vercel Hobby (free plan) paired with Neon PostgreSQL managed database with transaction connection pooling at zero monthly cost. | Cost audit documents $0.00 monthly spend across all deployed services at launch. |
| **NFR-COST-002** | Free-Tier Limits & Portability Disclaimer | The system documentation must record all verified free-tier limits, compute sleep policies, and connection quotas prior to provider selection. The documentation shall explicitly state that cloud providers do not guarantee eternal free tiers and must verify a local Docker Compose PostgreSQL configuration as a permanent self-hosted fallback. | Operations checklist in Phase 10 details verification of cloud quotas and verifies local Docker Compose deployment. |
| **NFR-COST-003** | No Paid API Dependencies | The codebase must contain zero dependencies on external paid SaaS APIs (e.g., paid auth services, SMS gateways, AI APIs, paid mapping services). | Dependency audit confirms all packages use permissible open-source licenses (MIT, Apache-2.0, BSD). |

---

## 4. Separation of Mandatory Requirements vs. Future Enhancements

| Feature / Domain | Mandatory for Initial Release (Phases 1–10) | Explicitly Deferred Future Enhancement |
| :--- | :--- | :--- |
| **Hosting Target** | Vercel Hobby (Web + API) + Neon Managed PostgreSQL with connection pooler + Local Docker fallback. | Multi-region edge database replication, paid enterprise cloud tiers. |
| **Currencies** | Native support for `USD`, `EGP`, `SYP` (New Syrian Pound only) with exact `DECIMAL(14, 2)` precision and strict currency isolation. | Currency exchange rates, automated conversion calculators, old-denomination historical redenomination/normalization, or additional global currencies. |
| **Localization** | Full English & Arabic, complete RTL/LTR mirroring, localized dates, numbers & currencies. | Additional languages (French, Spanish, German, etc.). |
| **Theming** | Light and Dark modes with persistent setting and WCAG AA contrast. | Custom user-generated color themes and tint customizations. |
| **Habits** | Positive & unwanted habits, trigger tracking, replacement linking, non-punitive trend metrics. | Wearable device integration (Apple Health, Google Fit) for automated habit sensing. |
| **Finances** | Manual transaction entry in `USD`/`EGP`/`SYP`, hierarchical categories, monthly budgets, savings targets, CSV export/import. | Automated bank feeds (Plaid, Open Banking APIs) — excluded to maintain privacy and zero cost. |
| **Tasks & Projects** | Hierarchical tasks, schedule-anchored recurrence rules, milestones, project progress tracking. | Multi-user team collaboration, Kanban boards with real-time multiplayer sockets. |
| **Notes** | Markdown notes, explicit relational foreign keys (`taskId`, `projectId`, `goalId`, `habitDefinitionId`), full-text search, export. | Collaborative rich-text CRDTs, audio transcription. |
| **AI / Machine Learning** | **Smart Capture only** (ADR-0002): deterministic parser + AI interpretation fallback with user confirmation. All other calculations are deterministic; no AI elsewhere. | Owner-approved scope change 2026-12-26. |

### 4.1 Connected System Requirements (owner-approved 2026-12-26, ADR-0002)

| ID | Requirement | Verification |
| :--- | :--- | :--- |
| FR-CONN-001 | Optional direct links Habit→Goal, SavingsTarget→Goal, Transaction→Project, and one Life Area per task/project/goal/habit/note; unlink/delete never deletes the other record; cross-account linking fails. | DB integration tests (`connected.integration.test.ts`) |
| FR-CONN-002 | HABIT_CONSISTENCY uses eligible scheduled opportunities in a rolling 30-day timezone-aware window; paused/archived/no-opportunity habits are not measurable (null, not 0/100). | Contract unit tests |
| FR-CONN-003 | Inbox membership is explicit and user-controlled; unlinked ≠ inbox; items leave only via documented process actions. | DB integration tests |
| FR-CONN-004 | Related Items, detail pages, EntityPicker, Life Areas, Inbox, Search, Dashboard, Organize, Calendar, and Goal Roadmap have web+mobile parity before any row is called complete. | Parity matrix in PR/report |
| FR-CONN-005 | Search/organize/dashboard/calendar are deterministic; AI is confined to Smart Capture; organize suggestions state reasons, are dismissible, and never auto-modify. | Code review + integration tests |
| FR-CONN-006 | Finance aggregation is exact and per-currency (USD/EGP/new SYP), never combined or converted; invalid filters return 400 rather than unfiltered data; export is complete beyond one page. | DB integration tests |
