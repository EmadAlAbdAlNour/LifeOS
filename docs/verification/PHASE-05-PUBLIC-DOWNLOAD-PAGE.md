# Life OS: Phase 5 — Public Download Page (`/download`) Verification

**Scope:** Public Android APK Download Page, Dynamic Vercel Blob Integration, Dual Localization, and Checksum Integrity  
**Branch:** `chore/lifeos-verify-01-07`  
**Date:** 2026-10-31  
**Target Repository:** Life OS Monorepo  

---

## 1. Executive Summary

Phase 5 delivers a dedicated, public-facing distribution landing page (`/download`) and programmatic API endpoint (`GET /api/release/latest`) for the Life OS Android application. 

The implementation satisfies all architectural, security, and design token requirements:
1. **Zero Telemetry (`FR-DATA-002`)**: No external trackers, third-party analytics, fonts, or scripts.
2. **Dual Localization (`en` / `ar`)**: Full bilingual support with immediate language switching and dynamic RTL/LTR layout direction mirroring.
3. **Dual Appearance**: Respects user theme preference (Light / Dark) using semantic design token CSS variables (`packages/design-tokens`).
4. **Resilient Data Fetching**: Server-rendered via Next.js App Router with dynamic Vercel Blob metadata querying. Gracefully renders an informative empty state if no release has been published or if tokens are unconfigured in local environments.
5. **Cryptographic Integrity & Verification**: Prominently displays the full SHA-256 checksum with one-click copy, terminal verification commands (PowerShell and Linux `sha256sum`), and manual APK installation guidance.
6. **Programmatic Endpoint**: Introduces `GET /api/release/latest` returning standardized `ApiSuccessResponse<ReleaseMetadata>` for automated client update checks.

---

## 2. Implemented Components & Routes

### 2.1 Route Handler & Views
- **`apps/web/src/app/download/page.tsx`**: Next.js App Router Server Component. Dynamically fetches release metadata via `getLatestRelease()` and `listReleases()`. Sets SEO and OpenGraph metadata tags.
- **`apps/web/src/app/download/download-view.tsx`**: Client Component (`'use client'`). Handles interactive state:
  - Header with branding, language switcher (`English` / `العربية`), theme toggle (`Light` / `Dark`), and link back to home (`/`).
  - Hero banner with native Android APK badge, Android 8.0+ compatibility tag, and privacy guarantee.
  - Release card displaying version, build number, file size (MB), release date, target SDK (Android 15 / API 35), minimum SDK (Android 8.0 / API 26), and supported architectures (`arm64-v8a` & `x86_64`).
  - Direct download action button pointing to `release.downloadUrl`.
  - SHA-256 checksum block with clipboard copy feedback.
  - Release notes list.
  - Terminal checksum verification instructions for Windows PowerShell (`Get-FileHash`) and Linux/macOS (`sha256sum`).
  - Manual installation walkthrough.
  - Historical versions accordion (displaying up to 3 retained releases).
  - Empty state fallback when no release is available.
- **`apps/web/src/app/api/release/latest/route.ts`**: Programmatic API endpoint returning the latest release metadata envelope (`NFR-ERR-001` compliant).
- **`apps/web/src/locales/en.json` & `ar.json`**: Comprehensive translation keys covering all download page labels, instructions, and error states.

---

## 3. Verification Evidence

### 3.1 Monorepo Typechecking
```
$ turbo run typecheck
   • turbo 2.11.10
   • Packages in scope: @lifeos/api-client, @lifeos/config, @lifeos/contracts, @lifeos/database, @lifeos/design-tokens, @lifeos/mobile, @lifeos/validation, @lifeos/web
   • Running typecheck in 8 packages
   • Tasks: 7 successful, 7 total
   • Time: 55.03s
```

### 3.2 Next.js App Router Production Build
```
$ next build
▲ Next.js 16.4.3 (Turbopack)
✓ Running next.config.ts took 284ms
  Creating an optimized production build ...
✓ Compiled successfully in 6.7s
  Running TypeScript ...
  Finished TypeScript in 32.0s ...
  Generating static pages using 7 workers (29/29) in 2.0s

Route (app)
...
├ ƒ /api/release/latest
├ ƒ /download
...
```

### 3.3 Automated Vitest Suite
```
$ vitest run
 Test Files  60 passed (60)
      Tests  445 passed (445)
   Duration  28.47s
```
Includes dedicated release manager unit tests (`apps/web/test/release/manager.test.ts`):
- Deterministic filename generation (`lifeos-v0.1.0-b42-c3b3534.apk`).
- Safe null fallback on missing credentials.
- Three-version retention pruning logic.
- i18n key parity between `en` and `ar` dictionaries (`apps/web/test/i18n/parity.test.ts`).
