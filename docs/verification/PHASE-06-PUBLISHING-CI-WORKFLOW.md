# Life OS: Phase 6 — Publishing CI Workflow Verification

**Scope:** Continuous Integration Release Publishing Job (`publish-release`), Gate Protections, and Checksum Piping  
**Branch:** `chore/lifeos-verify-01-07`  
**Date:** 2026-10-31  
**Target Repository:** Life OS Monorepo  

---

## 1. Executive Summary

Phase 6 integrates the release publishing pipeline into the repository's primary GitHub Actions CI workflow (`.github/workflows/ci.yml`). 

The `publish-release` job implements strict architectural guardrails:
1. **Explicit Gate Protection**: Routine pushes and pull requests **NEVER** publish releases or touch Vercel Blob storage. Publishing only triggers when:
   - A maintainer triggers `workflow_dispatch` with `publish_release: true`, OR
   - A verified semantic version tag is pushed (`v*.*.*`).
2. **Quality Gate Dependency**: Publishing is gated by `needs: [verify, android-build]`. If any unit test, integration test, lint check, typecheck, or native Gradle compilation step fails, publishing is completely bypassed.
3. **Cryptographic Checksum Verification**: The `android-build` job computes the SHA-256 hash immediately upon compilation and exports it as a step output (`apk_sha256`). The `publish-release` job receives this value as `${{ needs.android-build.outputs.apk_sha256 }}` and enforces that the downloaded APK artifact matches the exact binary compiled on the build runner before initiating the upload.
4. **Vercel Blob Publishing**: Executes `node scripts/publish-release.mjs` with parameters:
   - Target APK file path
   - Normalized semantic version
   - Deterministic GitHub run number
   - Commit SHA and commit message
   - Release notes
   - Expected SHA-256 hash
5. **Retention Enforcement**: Automatically prunes historical APK blobs from Vercel Blob storage, retaining strictly the latest 3 versions to stay well within free storage boundaries.
6. **Graceful Credential Guard**: If `BLOB_READ_WRITE_TOKEN` is missing from repository secrets, the job prints an actionable diagnostic error guiding the maintainer to configure the secret in repository settings.

---

## 2. Implemented Workflow Configuration

### 2.1 Trigger Definitions (`.github/workflows/ci.yml`)
```yaml
on:
  push:
    branches:
      - main
      - chore/lifeos-verify-01-07
    tags:
      - 'v*.*.*'
  pull_request:
    branches:
      - main
  workflow_dispatch:
    inputs:
      publish_release:
        description: 'Publish APK to Vercel Blob distribution storage'
        required: false
        type: boolean
        default: false
      version:
        description: 'Override release version (default: from package.json)'
        required: false
        type: string
      release_notes:
        description: 'Custom release notes for this build'
        required: false
        type: string
```

### 2.2 Checksum Output in Build Job
```yaml
      - name: Verify APK output and metadata
        id: apk-meta
        run: |
          APK_PATH="apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk"
          ...
          SHA=$(sha256sum "$APK_PATH" | awk '{print $1}')
          echo "sha256=$SHA" >> "$GITHUB_OUTPUT"
```

### 2.3 Publish Job Architecture
```yaml
  publish-release:
    name: Publish Android Release to Vercel Blob
    runs-on: ubuntu-latest
    needs: [verify, android-build]
    if: |
      always() &&
      needs.verify.result == 'success' &&
      needs.android-build.result == 'success' &&
      (
        (github.event_name == 'workflow_dispatch' && inputs.publish_release == true) ||
        startsWith(github.ref, 'refs/tags/v')
      )
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup pnpm
        uses: pnpm/action-setup@v4
        with:
          version: 11.22.0

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: 'pnpm'

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Download built APK artifact
        uses: actions/download-artifact@v4
        with:
          name: lifeos-app-debug
          path: download-artifact

      - name: Check secret availability
        run: |
          if [ -z "${{ secrets.BLOB_READ_WRITE_TOKEN }}" ]; then
            echo "::error::BLOB_READ_WRITE_TOKEN secret is not set in GitHub repository secrets."
            echo "To publish releases, please configure BLOB_READ_WRITE_TOKEN in Repository Settings -> Secrets and variables -> Actions."
            exit 1
          fi

      - name: Publish Release to Vercel Blob
        env:
          BLOB_READ_WRITE_TOKEN: ${{ secrets.BLOB_READ_WRITE_TOKEN }}
          EXPECTED_SHA256: ${{ needs.android-build.outputs.apk_sha256 }}
        run: |
          APK_FILE=$(find download-artifact -name "*.apk" | head -n 1)
          ...
          node scripts/publish-release.mjs \
            --apk-path "$APK_FILE" \
            --version "$VERSION" \
            --build-number "${{ github.run_number }}" \
            --commit-sha "${{ github.sha }}" \
            --commit-message "${{ github.event.head_commit.message || 'Automated release publish' }}" \
            --release-notes "$RELEASE_NOTES" \
            --expected-sha256 "$EXPECTED_SHA256"
```

---

## 3. Security and Safety Guarantees

1. **No Accidental Publishing**: Standard branch pushes to `main` and `chore/lifeos-verify-01-07` or pull requests will only execute `verify` and `android-build`. The `publish-release` job will be skipped unless explicitly authorized.
2. **Deterministic Artifact Verification**: Downloaded artifact binary SHA-256 is guaranteed to match the build runner's output before any network write is performed.
3. **No Unencrypted Secrets in Code**: `BLOB_READ_WRITE_TOKEN` is injected strictly via GitHub Actions secrets and never written to disk or logs.
