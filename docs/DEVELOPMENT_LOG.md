## 2026-12-21: Repository Cleanup — Generated Exports and Obsolete Diagnostics

### Scope
A maintenance-only cleanup after the mobile experience merge. No product behavior, API contracts, database schema, dependencies, or runtime feature scope changed.

### Changes
- Removed tracked Expo web export output under `apps/mobile/dist-web-live/` and `apps/mobile/dist-web-shots/`. These are generated bundles, explicitly covered by the existing `.gitignore` rule for `apps/mobile/dist-web*/`, and are reproducible through Expo export.
- Removed unused historical diagnostic entry points `minimal-entry.js`, `probe-entry.js`, and `breadcrumb-entry.js`. Repository-wide code search found no active references; the current opt-in diagnostic path uses `walk-entry.js`.
- Removed the merged feature branch from the CI push trigger; `main` remains the production push trigger and pull requests targeting `main` remain covered.
- Renamed the CI diagnostic artifact and step labels from “Breadcrumb” to “Walk diagnostic” to match the actual `walk-entry.js` build.
- Audited the test tree against active source modules and CI configuration. No test file was removed: the existing tests cover active behavior, shared logic, integration boundaries, or regression guards; filename similarity alone was not treated as proof of duplication.

### Verification
- The post-merge CI run for `7615a3b` completed successfully, including PostgreSQL integration tests, typecheck, lint, unit/route tests, web build, Playwright E2E/accessibility, Android export, and Android release build.
- This cleanup branch requires its own CI run before merge. No local build is claimed from this environment.
