# Life OS — UI & Motion Skills Evaluation and Architecture (docs/UI_SKILLS.md)

This document records the evaluation, Antigravity compatibility verification, installation, and operational usage guidelines for the UI and motion skills installed in **Life OS**.

---

## 1. Source Repository, Licensing, and Verification Baseline

- **Repository**: [https://github.com/emilkowalski/skills](https://github.com/emilkowalski/skills)
- **Author / Origin**: Emil Kowalski (Design Engineering philosophy from Vercel, Linear, and [animations.dev](https://animations.dev))
- **Date of Verification and Installation**: 2026-10-28
- **Upstream Git Commit SHA**: `2d228630ba1446365f614a108cb8252f1feda202` (Verified via upstream clone snapshot, commit date: 2026-10-11)
- **License**: MIT License (Preserved in `.agents/skills/LICENSE`)
- **Installation Directory**: `.agents/skills/` (workspace-level Antigravity skills root)

---

## 2. Antigravity Compatibility and Discovery Verification

### 2.1 Discovery Mechanism
Antigravity discovers workspace customizations hierarchically:
1. **Workspace Skills Directory**: `.agents/skills/<skill_name>/` located at the repository root.
2. **Main Entry File**: Must be named `SKILL.md` with valid YAML frontmatter containing `name` and `description`.
3. **Progressive Disclosure**: Antigravity injects only skill names and descriptions into context initially. The full `SKILL.md` content and any referenced local documents (`RECIPES.md`, `STANDARDS.md`, `CATALOG.md`, `PICKER.md`, `AUDIT.md`, `PLAN-TEMPLATE.md`) are loaded on-demand when the skill is invoked.
4. **Execution Control**: Skills marked with `disable-model-invocation: true` (e.g., `review-animations`, `prototype`) are only triggered upon explicit request, preventing unintended automated invocations.

### 2.2 Installation Method
- **Method Used**: Minimal, deterministic, and reproducible file-based copy from the official upstream repository snapshot into `.agents/skills/`.
- **Integrity**: Preserved all internal relative markdown links (`[RECIPES.md](RECIPES.md)`, `[STANDARDS.md](STANDARDS.md)`, `[CATALOG.md](CATALOG.md)`, `[PICKER.md](PICKER.md)`, `[AUDIT.md](AUDIT.md)`).
- **Safety**: No arbitrary scripts were run. Zero npm packages or project dependencies were installed. No existing files were overwritten.

---

## 3. Comprehensive Evaluation Matrix

All 15 skills available in the upstream repository were inspected. 12 skills were determined to be relevant and aligned with Life OS architecture, while 3 skills were intentionally excluded.

| Skill Name | Purpose | Suitable for Web (Next.js) | Suitable for Mobile (Expo) | Guidance Type | Life OS Alignment & Recommendation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`emil-design-eng`** | Core philosophy on UI polish, component craft, animation frequency gating, and invisible details. | **Yes** | **Conceptual** | General philosophy + Web CSS | **Installed**: Foundational craft bar for all UI development. |
| **`animate`** | Builds web animations from scratch with strict frequency, purpose, tool, and curve gating. Includes `RECIPES.md`. | **Yes** | **No** | Web-specific (CSS, WAAPI, Motion) | **Installed (Web Only)**: Strictly for web animation implementation. |
| **`animate-expo`** | Builds mobile animations in React Native/Expo using Reanimated worklets, Gesture Handler, and Expo Router. Includes `RECIPES.md`. | **No** | **Yes** | Mobile-specific (Expo / RN UI thread) | **Installed (Mobile Only)**: Strictly for mobile animation in Expo using compatible native APIs. |
| **`review-animations`** | Reviews animation and motion code against 10 non-negotiable craft standards. Includes `STANDARDS.md`. | **Yes** | **Yes** | General review method + standards | **Installed**: Mandatory verification tool for motion diffs. |
| **`improve-animations`** | Surveys codebase motion as an advisor; produces prioritized audits and self-contained plans. Includes `AUDIT.md` and `PLAN-TEMPLATE.md`. | **Yes** | **Yes** | Read-only audit & planning | **Installed**: Audit and roadmap tool for motion refinement. |
| **`find-animation-opportunities`** | Restrained search for moments that genuinely benefit from motion (caps suggestions at 5–7). | **Yes** | **Yes** | General search & restraint filter | **Installed**: Evaluates candidate motion with strict filtering. |
| **`animation-performance`** | Keeps web animations within the 16.7ms/8ms frame budget; diagnoses frame drops and GPU pipeline issues. | **Yes** | **Conceptual** | Web-specific (DOM render pipeline) | **Installed**: Web performance diagnostic tool. |
| **`animation-vocabulary`** | Reverse-lookup glossary translating sensory descriptions into precise animation terminology. | **Yes** | **Yes** | General terminology | **Installed**: Shared design language and prompt precision. |
| **`apple-design`** | Apple WWDC fluid interface principles (direct manipulation, interruptibility, velocity inheritance, springs). | **Yes** | **Principles only** | Web-oriented examples + General theory | **Installed**: Guides physical feel. General design principles may inform mobile decisions, but its web-specific implementation examples (DOM/CSS) must **NOT** be copied into React Native. |
| **`break-ui`** | Adversarial stress-testing with worst-case data (long strings, RTL, non-Latin text, extreme numbers, zero items). Includes `CATALOG.md`. | **Yes** | **Yes** | General testing methodology | **Installed**: Crucial for Arabic RTL, currency, and boundary validation. |
| **`mobile-native`** | Viewport, touch, hover, and meta-tag fixes for web apps running on mobile browsers (100dvh, safe areas, tap delay). | **Yes** | **No** | Web-on-mobile platform fixes | **Installed**: Responsive web optimization for mobile devices. |
| **`prototype`** | Generates 3 divergent UI directions behind an interactive switcher (`PICKER.md`) before implementation. | **Yes** | **Conceptual** | Web prototyping harness | **Installed**: Rapid UI exploration without polluting production code. |
| **`write-swift`** | Swift 6 language guide (value types, Swift concurrency, actors, Swift Testing). | **No** | **No** | Native Swift language specific | **EXCLUDED**: Life OS mobile is Expo + React Native + TypeScript. Zero Swift code exists in the repository. |
| **`pick-ui-library`** | Curated catalog recommending third-party npm libraries (base-ui, cmdk, Sonner, recharts, virtuoso, cva). | **Web only** | **No** | Third-party package catalog | **EXCLUDED**: Directly conflicts with Life OS's minimal dependency rule (`AGENTS.md` §6.2) and custom design tokens. |
| **`ask-sonner`** | Documentation and troubleshooting guide specifically for the `sonner` toast npm package. | **Web only** | **No** | Library-specific manual | **EXCLUDED**: `sonner` is not an approved Life OS dependency. Cross-platform notifications must follow unified design tokens. |

---

## 4. Skills Installed and Justification

The following 12 skills have been installed in `.agents/skills/`:

### 4.1 Foundational Craft & Standards
1. **`emil-design-eng`** (`.agents/skills/emil-design-eng/SKILL.md`):
   - *Why*: Establishes the core philosophy that unseen details compound into quality. Provides the "Frequency Gate" (100+/day actions never animate; occasional actions animate sub-300ms) and the Before/After review table requirement.
2. **`review-animations`** (`.agents/skills/review-animations/SKILL.md`, `STANDARDS.md`):
   - *Why*: Provides non-negotiable review standards (no `transition: all`, no `scale(0)`, sub-300ms duration, responsive easing, interruptibility, GPU-only properties, and accessibility).
3. **`apple-design`** (`.agents/skills/apple-design/SKILL.md`):
   - *Why*: Translates Apple's fluid interface principles (direct manipulation, velocity preservation, critically damped springs) into concrete interaction models.
   - *Platform Boundary*: Contains web-oriented implementation guidance; general design principles may inform mobile decisions, but its web-specific implementation examples (DOM/CSS) must **NOT** be copied into React Native.

### 4.2 Platform-Specific Builders
4. **`animate`** (`.agents/skills/animate/SKILL.md`, `RECIPES.md`):
   - *Why*: Strictly web-specific motion builder for Next.js. Enforces CSS transitions/animations as the primary tool before reaching for JavaScript animation libraries.
5. **`animate-expo`** (`.agents/skills/animate-expo/SKILL.md`, `RECIPES.md`):
   - *Why*: Strictly mobile-specific motion builder for Expo / React Native. Exclusively uses compatible native APIs and Expo-supported libraries (Reanimated worklets, Gesture Handler, Expo Router, expo-haptics) on the UI thread.
6. **`mobile-native`** (`.agents/skills/mobile-native/SKILL.md`):
   - *Why*: Eliminates web tells on mobile devices (removes tap highlight, fixes 100dvh viewport height, prevents input auto-zoom with 16px minimum font size, respects safe-area insets).

### 4.3 Diagnostics, Auditing, and Exploration
7. **`animation-performance`** (`.agents/skills/animation-performance/SKILL.md`):
   - *Why*: Keeps web animations within the 16.7ms (60fps) or 8ms (120fps) frame budget by strictly animating composite-only properties (`transform` and `opacity`) and avoiding layout recalculation storms.
8. **`find-animation-opportunities`** (`.agents/skills/find-animation-opportunities/SKILL.md`):
   - *Why*: Highly restrained search tool that rejects gratuitous motion and identifies genuine usability gaps (e.g., feedback on pressable elements, preventing jarring state teleports).
9. **`improve-animations`** (`.agents/skills/improve-animations/SKILL.md`, `AUDIT.md`, `PLAN-TEMPLATE.md`):
   - *Why*: Generates structured, read-only audit roadmaps for codebase motion without mutating source files.
10. **`break-ui`** (`.agents/skills/break-ui/SKILL.md`, `CATALOG.md`):
    - *Why*: Adversarial UI stress-testing. Tests extreme text lengths, non-Latin/Arabic scripts, zero-count states, and extreme numeric quantities.
11. **`prototype`** (`.agents/skills/prototype/SKILL.md`, `PICKER.md`):
    - *Why*: Enables building divergent UI directions behind an isolated switcher to make informed design choices before touching production files.
12. **`animation-vocabulary`** (`.agents/skills/animation-vocabulary/SKILL.md`):
    - *Why*: Provides exact terminology when discussing and specifying motion effects.

---

## 5. Skills Intentionally Excluded and Rationale

1. **`write-swift`**:
   - *Reason*: Life OS is built on TypeScript across Next.js (web) and Expo / React Native (mobile). Swift is not part of the tech stack. Retaining this skill would create dead context and potential confusion for agent language selection.
2. **`pick-ui-library`**:
   - *Reason*: Directly conflicts with Life OS's architectural boundary (`AGENTS.md` §6.2: "Avoid adding third-party npm packages when standard library or simple utility functions suffice"). Life OS relies on a custom semantic token package (`packages/design-tokens`) and vanilla CSS for web, avoiding arbitrary component libraries that bypass our tokenized theming.
3. **`ask-sonner`**:
   - *Reason*: `sonner` is a third-party npm toast library for React DOM that has not been evaluated or approved for Life OS. Notifications must be designed as part of the unified cross-platform design token system and support bilingual LTR/RTL layouts natively.

---

## 6. Alignment with Mandatory Life OS Product Requirements

Future agents utilizing these skills must strictly enforce these product requirements:

### 6.1 Localization (English LTR and Arabic RTL)
- **Bidirectional Motion**: All directional transforms (`translateX`, slide-in, chevron rotations, drawer translations) must dynamically mirror in RTL layout. A drawer opening from the start edge enters from the left in English (`translateX(-100%)`) and from the right in Arabic (`translateX(100%)`).
- **Data Edge Testing (`break-ui`)**: Use `break-ui` with Arabic text fixtures to verify that font line-height, text truncation, and bidi isolation (`<bdi>`) render cleanly without clipping or misaligning icons.

### 6.2 Dual Appearance (Light & Dark Themes)
- **Semantic Tokens Only**: Never use hardcoded color literals in animations or transitions. All color transitions must reference semantic design tokens (e.g., `var(--color-surface-elevated)`).
- **Subtle Elevation**: Light theme uses subtle border contrast and soft drop-shadows; dark theme uses elevated surface fills rather than heavy black borders.

### 6.3 Restraint and Motion Budgets
- **Zero Animation on High-Frequency Actions**: Command palette toggles, keyboard navigation, and tab switches must have instant transitions (`0ms`).
- **Sub-300ms Ceiling**: All standard UI transitions (dropdowns, dialogs, drawers) must complete within 150ms–250ms with custom `ease-out` curves.
- **`prefers-reduced-motion`**: Mandatory on every animation. Reduced motion retains comprehension transitions (subtle opacity crossfades) while eliminating physical movement and position shifts.

### 6.4 Zero AI, Platform Boundaries, and Strict Dependency Guardrails
- **Platform Separation**: Never use browser DOM APIs in mobile code or React Native primitives in web code. `animate` is web-only; `animate-expo` is mobile-only; `apple-design` provides fluid interface concepts, but its web-specific code examples must not be ported to mobile. Mobile implementations must use compatible native APIs and Expo-supported libraries.
- **Dependency Guardrail**: A skill suggesting a dependency does not authorize automatic installation. Before adding animation or UI dependencies, verify that the feature actually needs the dependency, check compatibility with the project's chosen Expo SDK and Next.js versions, and explain the trade-off.
- **No Dependencies During Documentation**: Zero application dependencies installed during Phase 0 or Phase 0.5.
- **No Third-Party Animation Bloat**: Do not install heavy animation runtimes for basic transitions. Use native CSS transitions on web and native Reanimated worklets on mobile.
- **Deterministic Logic**: Motion parameters are deterministic, referencing shared token scales rather than dynamic external services.

---

## 7. How Future Agents Should Use These Skills

Agents working in Phase 6 (Web) and Phase 7 (Mobile) should consult the installed skills according to this workflow:

1. **When designing a new component**:
   - Consult `emil-design-eng` for interaction principles and feedback states.
   - For web, build animations using `animate` (following `RECIPES.md`).
   - For mobile, build animations using `animate-expo` (following `RECIPES.md`), using only Expo-compatible APIs.
   - Consult `apple-design` for fluid spring physics and gesture direct manipulation principles, but implement them via `animate` on web or `animate-expo` on mobile without copying web DOM code into React Native.
2. **When exploring UI alternatives**:
   - Invoke `prototype` to create divergent options behind a temporary picker harness without altering production code.
3. **When verifying or reviewing a UI diff**:
   - Explicitly invoke `review-animations` to check the diff against the 10 Non-Negotiable Standards in `STANDARDS.md`.
   - Use `break-ui` to stress-test components with Arabic text, empty states, and extreme decimal values before claiming completion.
4. **When debugging stutter or dropped frames**:
   - For web: Use `animation-performance` to inspect composite vs. layout bottlenecks.
   - For mobile: Use `animate-expo` to ensure animations run on the UI thread worklet runtime.

---

*Verified and installed: 2026-10-28. Upstream Git Commit SHA: `2d228630ba1446365f614a108cb8252f1feda202` (MIT License preserved in `.agents/skills/LICENSE`).*
