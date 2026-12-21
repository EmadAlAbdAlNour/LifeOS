# Life OS — Mobile / Web Functional Parity Audit

**Baseline:** `main` at `7615a3b269af8ab2a157f725c681b8b9642cc04b`  
**Scope:** Compare user-visible behavior and supported workflows, not implementation details. Both clients continue to use the same authenticated API and shared contracts.

## Confirmed mobile capabilities missing or less complete on web

| Capability | Mobile behavior | Web baseline | Parity action |
| --- | --- | --- | --- |
| Offline data access | Read-through cache displays last successful reads and labels cached data with its age. | Shell detects offline state, but feature pages require a network response and show an offline error. | Add browser persistence and stale-data presentation before claiming full offline parity. |
| Offline writes | Queues writes while disconnected, replays in order, and exposes rejected writes for retry/discard. | No equivalent write queue or failed-write recovery UI. | Port carefully with browser storage, ordering, conflict/error semantics, and regression tests. |
| App lock | Optional native biometric/device-authentication gate covers the app when it backgrounds. | No equivalent local re-authentication gate. | Investigate WebAuthn/platform authenticator support; do not claim browser biometrics are universally available. |
| Scheduled reminders | OS-scheduled daily planning and habit notifications at configured local times. | No browser reminder scheduler. | Requires a browser notification strategy; persistent reminders while the browser is closed need service-worker push delivery, not an in-page timer. |
| Note writing experience | Full-screen note page, 700ms autosave, structured Markdown blocks and formatting toolbar. | Modal editor with explicit Save and Markdown write/preview, but no formatting toolbar or autosave. | Port toolbar first while preserving web-only note relationships and exports; then implement reliable autosave. |
| Stale-data and failed-write feedback | Screens show cache timestamps and explicit failed-write actions. | No matching cache timestamp / queued-write UI. | Port together with browser offline support, not as decorative status labels. |

## Areas with existing parity

- Core task, habit, project, goal, finance, note, weekly review, settings, and global search domains exist on both clients.
- Both clients use the same API domain methods and shared DTOs; the parity gap is primarily client-side UX and resilience.
- Arabic/English and Light/Dark support already exist on both platforms.

## Web capabilities to preserve

- Notes can link to projects, goals, tasks, and habits; web also has Markdown and batch export.
- Web task forms expose due-time and recurrence interval/timezone controls beyond the mobile create form.
- Web finance supports browser downloads/import/export workflows that must not be lost when aligning screens.

## Implementation order

1. Note editor formatting parity (small, deterministic, shared Markdown format).
2. Note autosave and full-screen editor parity, retaining web-only relations and export actions.
3. Browser offline cache and write queue with explicit retry/discard behavior.
4. Browser re-authentication and reminders only after platform/security feasibility is verified.

## Platform boundary

Parity means equivalent user outcomes where the platform supports them. Native biometric prompts and OS-scheduled notifications cannot be reproduced by a page-only JavaScript timer or a cosmetic toggle. WebAuthn and Web Push need explicit permission, secure-context requirements, fallback behavior, and tests. No paid service, telemetry, or external AI dependency is introduced by this audit.


## Expanded checklist — latest mobile completion pass

**Mobile baseline remains:** `7615a3b269af8ab2a157f725c681b8b9642cc04b`.  
This section explicitly includes the latest mobile work merged before the web parity branch was started. Items below are tracked separately as confirmed platform gaps, mobile regressions/bugs to verify, or UX consistency work. A mobile-only native capability is not to be copied as a fake web toggle.

### A. Confirmed mobile capabilities / web parity to verify

- [ ] **Home / Daily Focus:** compare the latest Home composition and Focus card against web. Verify whether Daily Focus is a real mobile capability in the baseline and add the equivalent web workflow if missing.
- [ ] **Global Quick Capture:** mobile entry points and quick-add routes for tasks/habits (and any other supported entity) must have equivalent web entry points. Verify the complete set from the current mobile screen and navigation code before implementation.
- [ ] **Home quick actions:** compare quick actions for creating an expense and recording a habit; add missing web actions without duplicating existing flows.
- [ ] **Activity timeline:** determine whether the latest mobile build has a real activity feed/timeline. If it is only a proposed enhancement rather than an existing mobile feature, keep it as a product enhancement, not a parity defect.
- [ ] **Contextual empty states:** align web empty states with the mobile EmptyState patterns and contextual next actions across Home, Tasks, Habits, Finances, Notes, Projects, Goals, and Weekly Review.
- [ ] **Dashboard personalization:** verify whether mobile actually supports rearranging/hiding dashboard sections. If not present in mobile, do not classify it as parity work; retain as a separate enhancement idea.
- [ ] **Finances — budgets:** compare create/read/update/delete for budgets on both clients and complete any missing web operations.
- [ ] **Finances — savings targets:** compare create/read/update/delete for savings targets on both clients and complete any missing web operations.
- [ ] **Notes — structured formatting:** keep the new web toolbar aligned with mobile formatting actions (bold, italic, heading, bullets, numbered list, checklist), including selection behavior and Arabic/RTL.
- [ ] **Notes — full-page editor and autosave:** mobile uses a dedicated full-page note route and a 700ms autosave flow. Bring equivalent web editing behavior while preserving web-only note relations (projects, goals, tasks, habits) and export/batch actions.
- [ ] **Offline read cache:** web should display the last successful data when offline and clearly show its cache timestamp, matching mobile's read-through cache behavior.
- [ ] **Offline write queue:** web should queue eligible writes while offline, replay in order, show pending state, and expose rejected writes with retry/discard actions. Preserve server rejection semantics; do not silently drop writes.
- [ ] **Failed-write and stale-data UI:** show accurate cache age and failed-write recovery controls in the relevant web screens, not decorative indicators.
- [ ] **App lock / re-authentication:** investigate a secure browser equivalent to the mobile biometric/device-auth lock. Use WebAuthn/platform authenticator only where supported and provide a clear fallback; do not promise universal biometric support.
- [ ] **Reminders:** mobile schedules local OS notifications for daily planning and habit check-ins. Investigate Web Push/service-worker support for web; an in-page timer is not equivalent when the browser is closed.
- [ ] **Navigation and responsive UX:** compare mobile's four-tab bottom navigation plus More destinations with web's navigation model. Preserve discoverability and avoid hiding core domains.
- [ ] **Arabic / RTL and themes:** check all affected screens in Arabic RTL and English, and in Light/Dark modes. Preserve the latest navy/blue identity, rounded cards, spacing, and typography decisions from mobile.

### B. Latest mobile bugs and workflow regressions to verify on web and/or shared logic

- [ ] **Week starts Saturday:** verify Weekly Review week boundaries, labels, date ranges, and calculations use Saturday as the first day where this is the product rule. Check web and shared date helpers.
- [ ] **Home loading / duplicate requests:** verify the Home dashboard does not remain in an infinite loading state or issue duplicate requests during mount/focus/refresh.
- [ ] **Finance date handling:** verify finance dates are interpreted in the user's local timezone and do not shift because of UTC serialization/parsing.
- [ ] **Habit record failure feedback:** verify a failed habit check-in is surfaced clearly and never appears to have succeeded silently. Keep the non-punitive slip/reflection flow intact.
- [ ] **Quick action reliability:** verify expense and habit quick actions open the correct forms, submit once, handle errors, and refresh the relevant dashboard data.
- [ ] **Budget / savings target CRUD completeness:** test create, edit, delete, validation, empty states, and refresh after mutations rather than checking only whether a screen exists.

### C. Screen-by-screen comparison required before closing parity

- [ ] Home
- [ ] Tasks (including checklist, recurrence, due date/time, filters, edit/delete, and quick add)
- [ ] Habits (positive/unwanted flows, check-ins, slip reflection, edit/delete, and feedback)
- [ ] Weekly Review
- [ ] Finances (transactions, budgets, savings targets, date/timezone, import/export)
- [ ] Notes (full-page editing, formatting, autosave, relationships, export)
- [ ] Projects
- [ ] Goals
- [ ] Settings (language, theme, notifications, app lock and account settings)
- [ ] More / global navigation / search

### D. Preserve existing web advantages

- [ ] Keep web note links to projects, goals, tasks, and habits.
- [ ] Keep web Markdown preview and batch export.
- [ ] Keep web task due-time and recurrence interval/timezone controls.
- [ ] Keep web finance browser download/import/export workflows.
- [ ] Do not remove richer web workflows merely to make both interfaces visually identical.

### Completion rules

1. Treat the mobile baseline commit above as the source of truth for the latest mobile behavior.
2. For each checklist item, record one of: **confirmed gap**, **already at parity**, **platform-specific equivalent**, **bug fixed**, or **enhancement (not parity)**.
3. Do not implement a proposed enhancement as if it were a confirmed mobile feature without verifying the mobile source.
4. Implement in small, reviewable commits with focused tests. Run the full CI after each meaningful stage.
5. Do not change API contracts, database schema, dependencies, or shared business rules unless code inspection proves the change is required.
6. Do not merge this branch into `main` until the user explicitly approves.
