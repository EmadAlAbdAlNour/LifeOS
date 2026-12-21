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
